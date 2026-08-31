# Application d'arbre généalogique familial — Spécification technique
### Next.js (App Router) + Supabase

Basé sur tes réponses :
- **Une seule famille**, un seul arbre, un seul super admin.
- **Délégation en cascade récursive** : toute personne qui a la main sur une branche (le super admin sur tout l'arbre, ou un délégué sur sa propre branche) peut à son tour donner l'accès à **n'importe lequel de ses propres descendants** (pas seulement ses enfants directs), et ce descendant hérite alors du même pouvoir sur **sa propre sous-branche**. Le pouvoir ne peut que se rétrécir en descendant l'arbre, jamais s'étendre.
- **Création de compte manuelle** : c'est l'admin (super admin ou délégué) qui crée le compte du descendant (pas d'auto-inscription par email).
- **Arbre entier visible en lecture par tous les membres connectés** ; seule l'édition est restreinte à la branche déléguée.

---

## 1. Vue d'ensemble de l'architecture

```
┌─────────────────────┐        ┌──────────────────────────┐
│   Next.js (App Router) │ ──── │   Supabase                │
│  - Server Components   │      │   - Postgres (RLS)        │
│  - Server Actions      │      │   - Auth (comptes créés   │
│  - Client Components   │      │     via Admin API)        │
│    (arbre interactif)  │      │   - Storage (photos)      │
└─────────────────────┘        └──────────────────────────┘
```

Trois clients Supabase distincts côté Next.js :

| Client | Clé utilisée | Où | Usage |
|---|---|---|---|
| `supabaseBrowser` | anon key | Composants client | Lecture de l'arbre (RLS = lecture ouverte à tout authentifié) |
| `supabaseServer` | anon key + session cookie (`@supabase/ssr`) | Server Actions / Route Handlers | Toutes les écritures (create/update person, délégation) — passe par RLS avec l'identité réelle de l'utilisateur |
| `supabaseAdmin` | **service role key** | Uniquement dans 1 seule Server Action, jamais exposée au client | Création manuelle des comptes utilisateurs (`auth.admin.createUser`) |

La clé `service role` ne doit **jamais** être utilisée côté client ni dans un composant qui pourrait fuiter — elle contourne toutes les RLS.

---

## 2. Modèle de données

### 2.1 Table `persons` — les nœuds de l'arbre

Chaque personne de la famille est une ligne, qu'elle ait ou non un compte utilisateur.

```sql
create table persons (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text,
  maiden_name text,
  gender text check (gender in ('M', 'F', 'other')),
  birth_date date,
  death_date date,
  is_deceased boolean generated always as (death_date is not null) stored,
  birth_place text,
  photo_url text,
  bio text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 2.2 Table `relationships` — les liens (générique, flexible)

Plutôt que des colonnes `father_id` / `mother_id` figées (qui gèrent mal l'adoption, les familles recomposées, plus de 2 parents connus, etc.), on utilise une table d'arêtes typées — le modèle le plus flexible pour un arbre généalogique :

```sql
create type relationship_type as enum ('parent', 'spouse');

create table relationships (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references persons(id) on delete cascade,
  related_person_id uuid not null references persons(id) on delete cascade,
  type relationship_type not null,
  -- pour 'parent' : person_id EST LE PARENT de related_person_id
  -- pour 'spouse' : relation symétrique, une seule ligne suffit (on gère la symétrie en lecture)
  marriage_date date,          -- pertinent si type = 'spouse'
  created_at timestamptz not null default now(),
  unique (person_id, related_person_id, type)
);

create index on relationships (person_id);
create index on relationships (related_person_id);
```

Avantages : un enfant peut avoir 2, 3 parents (adoption), une personne peut avoir plusieurs conjoints dans le temps, et on peut ajouter d'autres types plus tard (`sibling`, `guardian`...) sans migration lourde.

### 2.3 Table `permissions` — le cœur du système de délégation

C'est ici que vit la logique « qui peut gérer quelle branche ».

```sql
create table permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope_person_id uuid not null references persons(id) on delete cascade,
  -- l'utilisateur peut gérer scope_person_id ET tous ses descendants
  granted_by uuid references auth.users(id),
  is_super_admin boolean not null default false,
  -- si is_super_admin = true, scope_person_id est ignoré (accès à tout l'arbre)
  created_at timestamptz not null default now(),
  unique (user_id, scope_person_id)
);
```

- Le **super admin** a une ligne avec `is_super_admin = true` (peu importe `scope_person_id`, on l'ignore dans ce cas).
- Un **délégué** a une ligne `is_super_admin = false, scope_person_id = <id de sa propre fiche personne>` → il peut gérer sa fiche + toute sa descendance.
- Une personne peut avoir **plusieurs lignes** de permission si elle a reçu l'accès sur plusieurs branches distinctes (rare mais possible, ex: un oncle qui reçoit aussi la gestion de la branche d'un frère décédé).

### 2.4 Table `user_person_link` (qui-est-qui)

Pour relier un compte Supabase Auth à sa fiche dans l'arbre (utile pour l'UI : "voici ta fiche", et pour pré-remplir le `scope_person_id` par défaut) :

```sql
create table user_person_link (
  user_id uuid primary key references auth.users(id) on delete cascade,
  person_id uuid not null references persons(id) on delete cascade,
  password_set_by_admin boolean not null default true
);
```

`password_set_by_admin` ne sert **pas** à forcer quoi que ce soit : c'est juste un indicateur pour afficher, une fois, une bannière discrète et non bloquante suggérant de changer son mot de passe dans les paramètres. L'utilisateur peut l'ignorer et continuer à utiliser l'app normalement — aucun écran obligatoire, jamais.

---

## 3. Le modèle de permissions récursif

### 3.1 Fonction : "est-descendant-ou-soi-même"

Le cœur technique : déterminer si `target_person_id` fait partie de la sous-branche enracinée en `scope_person_id`. On utilise une fonction SQL récursive, réutilisable dans les RLS et dans l'application :

```sql
create or replace function is_in_scope(scope_person_id uuid, target_person_id uuid)
returns boolean
language sql
stable
as $$
  with recursive descendants as (
    select scope_person_id as id
    union all
    select r.related_person_id
    from relationships r
    join descendants d on r.person_id = d.id
    where r.type = 'parent'
  )
  select exists (select 1 from descendants where id = target_person_id);
$$;
```

### 3.2 Fonction : "l'utilisateur courant peut-il gérer cette personne ?"

```sql
create or replace function can_manage_person(target_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from permissions p
    where p.user_id = auth.uid()
      and (p.is_super_admin or is_in_scope(p.scope_person_id, target_person_id))
  );
$$;
```

### 3.3 RLS — lecture ouverte, écriture restreinte

```sql
alter table persons enable row level security;
alter table relationships enable row level security;
alter table permissions enable row level security;
alter table user_person_link enable row level security;

-- LECTURE : tout utilisateur connecté voit tout l'arbre
create policy "lecture arbre entier" on persons
  for select using (auth.role() = 'authenticated');

create policy "lecture relations" on relationships
  for select using (auth.role() = 'authenticated');

-- ÉCRITURE persons : seulement sur sa branche (ou tout, si super admin)
create policy "modifier sa branche" on persons
  for update using (can_manage_person(id))
  with check (can_manage_person(id));

create policy "creer un descendant" on persons
  for insert with check (auth.role() = 'authenticated');
  -- le rattachement (relationship parent->enfant) est lui-même contrôlé
  -- par la policy sur `relationships` ci-dessous, donc créer une fiche
  -- orpheline ne donne aucun droit tant qu'elle n'est pas rattachée.

-- ÉCRITURE relationships : il faut avoir la main sur le parent
create policy "rattacher un descendant" on relationships
  for insert with check (
    type = 'spouse' and can_manage_person(person_id)
    or
    type = 'parent' and can_manage_person(person_id)
  );

create policy "modifier une relation" on relationships
  for update using (can_manage_person(person_id))
  with check (can_manage_person(person_id));

create policy "supprimer une relation" on relationships
  for delete using (can_manage_person(person_id));

-- PERMISSIONS : un manager ne peut déléguer QUE dans sa propre sous-branche,
-- et jamais créer de nouveau super admin
create policy "voir les délégations de sa branche" on permissions
  for select using (
    exists (select 1 from permissions me where me.user_id = auth.uid() and me.is_super_admin)
    or user_id = auth.uid()
    or can_manage_person(scope_person_id)
  );

create policy "déléguer dans sa branche" on permissions
  for insert with check (
    not is_super_admin  -- seul un script d'admin (service role) peut créer un super admin
    and can_manage_person(scope_person_id)
  );

create policy "revoquer une délégation de sa branche" on permissions
  for delete using (can_manage_person(scope_person_id));
```

Points importants :
- **`can_manage_person` est `security definer`** pour pouvoir lire la table `permissions` sans provoquer une boucle de RLS infinie.
- Un manager **ne peut jamais** créer un `is_super_admin = true` par cette voie applicative (protégé par le `with check`) — seul un accès direct en base (toi, via le dashboard Supabase ou un script serveur avec la service role) crée le tout premier super admin.
- La délégation « en cascade » fonctionne automatiquement : si Awa reçoit `scope_person_id = Awa`, elle peut déléguer à son fils Kofi (`can_manage_person(Kofi)` est vrai puisque Kofi est dans la sous-branche d'Awa), et Kofi pourra à son tour déléguer à son propre fils, etc. — sans jamais toucher au code, uniquement via les données.

---

## 4. Authentification & création manuelle des comptes

Comme demandé, pas d'auto-inscription : c'est toujours un admin (super admin ou manager) qui crée le compte du descendant, depuis l'app. Connexion par **email + mot de passe uniquement** : ni lien magique, ni code OTP, à aucune étape (ni à la création du compte, ni à la connexion, ni au changement de mot de passe). Dans le dashboard Supabase (Authentication → Providers → Email), ne garder que "Email + Password" comme méthode de connexion active ; désactiver Magic Link et Email OTP s'ils sont activés par défaut — l'app ne s'appuie sur aucun des deux.

### Flux

1. Sur la fiche d'un descendant (dans sa propre branche), le manager clique **« Créer un accès »**.
2. Il saisit : email (ou un identifiant du type `prenom.nom@famille.local` si le descendant n'a pas d'email), et éventuellement génère un mot de passe temporaire.
3. Une **Server Action** (jamais exposée côté client) appelle la Supabase Admin API avec la **service role key** :

```ts
// app/actions/create-access.ts
'use server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createServerClient } from '@/lib/supabase/server'

export async function createAccessForPerson(personId: string, email: string, tempPassword: string) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Non authentifié')

  // 1. Vérifier via RLS que l'appelant a bien la main sur cette branche
  const { data: allowed } = await supabase.rpc('can_manage_person', { target_person_id: personId })
  if (!allowed) throw new Error('Vous ne gérez pas cette branche')

  // 2. Créer le compte (service role : bypass RLS et confirmation email)
  const admin = createAdminClient()
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true, // pas besoin de vérification email
  })
  if (error) throw error

  // 3. Lier le compte à la fiche + créer la permission (via le client "server",
  //    donc soumis aux RLS normales — cohérent avec ce que peut faire l'appelant)
  await supabase.from('user_person_link').insert({
    user_id: created.user.id,
    person_id: personId,
    password_set_by_admin: true,
  })
  await supabase.from('permissions').insert({
    user_id: created.user.id,
    scope_person_id: personId,
    granted_by: user.id,
  })

  return { email, tempPassword } // à communiquer manuellement (de vive voix, WhatsApp, etc.)
}
```

4. L'admin communique lui-même les identifiants au descendant (par oral, SMS, etc.).
5. Le descendant se connecte directement avec son email et son mot de passe — pas d'étape intermédiaire. Si `password_set_by_admin = true`, une bannière non bloquante ("Ton mot de passe a été défini par un administrateur — tu peux le changer dans Paramètres") peut s'afficher une fois ; l'utilisateur la ferme et continue, ou va changer son mot de passe quand il veut (`supabase.auth.updateUser({ password })`) sans qu'aucun écran ne le lui impose.

### Le tout premier super admin

Comme aucune UI ne peut créer de super admin (protégé par RLS), tu le crées une seule fois, à la main, via un script serveur (ou le SQL editor de Supabase) au moment du déploiement initial :

```sql
insert into permissions (user_id, scope_person_id, is_super_admin)
values ('<uuid-de-ton-compte>', '<n-importe-quelle-personne, ignoré>', true);
```

---

## 5. Structure du projet Next.js

```
app/
  (auth)/
    login/page.tsx              → email + mot de passe uniquement, pas d'OTP
  (app)/
    arbre/page.tsx              → vue globale de l'arbre (Server Component, lecture)
    personne/[id]/page.tsx      → fiche détaillée + formulaire d'édition conditionnel
    personne/[id]/acces/page.tsx→ gérer les délégations sur cette branche
    parametres/page.tsx         → changer son mot de passe à tout moment, jamais imposé
    layout.tsx                  → vérifie la session, injecte le contexte utilisateur
  actions/
    person.ts                   → createPerson, updatePerson, addRelationship
    access.ts                   → createAccessForPerson, revokeAccess
lib/
  supabase/
    browser.ts                  → client anon, pour composants client
    server.ts                   → client avec cookies de session (@supabase/ssr)
    admin.ts                    → client service role (usage serveur strict)
  permissions.ts                → helpers ex. getManageablePersonIds(userId)
components/
  tree/
    TreeView.tsx                → rendu interactif (ex: react-d3-tree, ou SVG custom)
    PersonNode.tsx
  person/
    PersonForm.tsx
    RelationshipPicker.tsx
  access/
    GrantAccessDialog.tsx
middleware.ts                   → rafraîchit la session Supabase sur chaque requête
```

### Vue « qui puis-je gérer » (utile pour l'UI)

Une fonction RPC réutilisable côté client pour n'afficher les boutons « Modifier » / « Déléguer » que là où c'est pertinent :

```sql
create or replace function get_my_manageable_person_ids()
returns table(person_id uuid)
language sql
stable
security definer
as $$
  with recursive my_scopes as (
    select scope_person_id, is_super_admin
    from permissions where user_id = auth.uid()
  ),
  descendants as (
    select p.id from persons p, my_scopes s
    where s.is_super_admin or p.id = s.scope_person_id
    union all
    select r.related_person_id
    from relationships r
    join descendants d on r.person_id = d.id
    where r.type = 'parent'
  )
  select id from descendants;
$$;
```

Appel côté Next.js : `const { data } = await supabase.rpc('get_my_manageable_person_ids')`, puis on croise ces IDs avec l'arbre affiché pour savoir où montrer les actions d'édition.

### Visualisation de l'arbre

Pour le rendu, deux options simples :
- **`react-d3-tree`** ou **`react-family-tree`** : composants prêts à l'emploi, gèrent bien les arbres avec conjoints et générations multiples.
- Un rendu **SVG maison** avec un algorithme de layout récursif si tu veux un contrôle total sur le style — plus de travail, à réserver pour une V2.

Recommandation MVP : `react-family-tree` (pensé spécifiquement pour les arbres généalogiques avec couples) ou une simple vue en accordéon/liste hiérarchique si l'aspect visuel n'est pas prioritaire au départ.

---

## 6. Photos et documents (Supabase Storage)

- Bucket `person-photos`, public en lecture (cohérent avec « arbre visible par tous »).
- Policy d'upload : seulement si `can_manage_person(person_id)` (en passant `person_id` dans le chemin du fichier, ex: `person-photos/<person_id>/photo.jpg`, et une policy Storage qui vérifie ce chemin).

```sql
create policy "upload photo si gestion autorisée"
on storage.objects for insert
with check (
  bucket_id = 'person-photos'
  and can_manage_person((storage.foldername(name))[1]::uuid)
);
```

---

## 7. Plan de mise en œuvre par phases

**Phase 1 — Fondations**
Schéma SQL complet (persons, relationships, permissions, user_person_link), fonctions `is_in_scope` / `can_manage_person` / `get_my_manageable_person_ids`, RLS, création manuelle du super admin, page de login (email + mot de passe, sans OTP) et page paramètres pour changer son mot de passe (optionnel, jamais imposé).

**Phase 2 — Gestion des personnes**
Formulaires création/édition de fiche personne, ajout de relations (parent, conjoint), suppression avec confirmation, upload de photo.

**Phase 3 — Visualisation**
Page `/arbre` avec le rendu graphique (ou hiérarchique) de l'ensemble de la famille, navigation vers chaque fiche.

**Phase 4 — Délégation**
UI « Créer un accès » sur une fiche descendant, liste des délégations actives sur une branche, révocation.

**Phase 5 — Finitions**
Recherche par nom, export PDF de l'arbre ou d'une fiche, historique des modifications (table `audit_log` optionnelle), invitations par email en complément de la création manuelle (si le besoin apparaît plus tard).

---

## 8. Recommandations complémentaires (à valider avec toi)

1. **Révocation des accès** : le modèle proposé permet nativement à un manager de révoquer une délégation qu'il a lui-même accordée, ou toute délégation dans sa sous-branche (utile si un accès a été donné par erreur). Rien à faire de plus, la policy `delete` sur `permissions` le permet déjà — je te le signale car ce n'était pas explicitement demandé mais c'est presque gratuit et évite une impasse en cas d'erreur.
2. **Historique** : pour une app familiale sensible (dates de décès, biographies), pense à une table `audit_log` (qui a modifié quoi et quand) — simple à ajouter avec un trigger générique.
3. **Volumétrie** : l'approche « fonction récursive » est largement suffisante pour un arbre familial (quelques centaines à quelques milliers de personnes). Si un jour l'arbre devient énorme (multi-familles fusionnées, généalogie sur 10 générations avec des milliers de branches), on pourra migrer vers une table de fermeture transitive (`closure table`) maintenue par triggers pour accélérer les policies RLS — mais ce n'est pas nécessaire au démarrage.
4. **Mot de passe temporaire** : comme il n'y a pas d'email de confirmation, pense à un mécanisme simple de génération de mot de passe temporaire lisible (ex: 3 mots + 2 chiffres) plutôt qu'une chaîne aléatoire illisible, pour faciliter la transmission orale à des membres de la famille peu à l'aise avec la technique.
