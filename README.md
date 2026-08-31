# Arbre généalogique familial

Application Next.js + Supabase pour tenir l'arbre d'**une** famille : le super
admin renseigne l'ensemble, puis délègue à un descendant le droit de remplir
**sa propre branche**, qui peut à son tour re-déléguer, récursivement et sans
limite de profondeur.

- Tout membre connecté **voit l'arbre entier**.
- Seule l'**édition** est restreinte à la branche déléguée.
- Le pouvoir ne peut que **se rétrécir en descendant** l'arbre, jamais s'étendre.

Spécification complète : [`docs/arbre-genealogique-spec.md`](docs/arbre-genealogique-spec.md).
Contexte pour Claude Code : [`CLAUDE.md`](CLAUDE.md).

---

## Démarrage

### 1. Dépendances

```bash
npm install
```

### 2. Variables d'environnement

Copie `.env.example` vers `.env.local` et renseigne :

| Variable | Où la trouver | Remarque |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | publique |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | idem (anon / publishable) | publique, protégée par les RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | idem (`service_role`) | **secrète** — contourne toutes les RLS |

`.env.local` contient déjà l'URL et la clé publique du projet. **La clé
`service_role` reste à renseigner** : sans elle, tout fonctionne sauf la
création de comptes descendants.

### 3. Base de données

```bash
npx supabase login
npx supabase link --project-ref ueuarzxefcuvslzrmlcl
npx supabase db push      # rejoue supabase/migrations/*.sql sur le projet distant
```

Garde le préfixe `npx` : `supabase/config.toml` est généré par une version
récente du CLI, et un binaire global plus ancien refuse de le parser
(`'experimental' has invalid keys: pgdelta`).

En local (nécessite Docker) :

```bash
npx supabase start
npx supabase db reset     # rejoue toutes les migrations
```

### 4. Réglages Supabase Auth (une fois)

Dashboard → Authentication → Providers → Email :

- garder **Email + Password** ;
- **désactiver Magic Link et Email OTP** ;
- **désactiver l'auto-inscription** (`enable_signup = false`, déjà posé dans
  `supabase/config.toml` pour le local).

L'app ne s'appuie sur aucun lien magique ni OTP, à aucune étape.

### 5. Créer le premier super admin

Aucune UI ne peut créer le *premier* super admin — c'est voulu.

1. Dashboard → Authentication → Users → *Add user* (email + mot de passe,
   *Auto Confirm User* coché).
2. SQL editor : coller [`scripts/bootstrap-super-admin.sql`](scripts/bootstrap-super-admin.sql),
   remplacer les trois valeurs en majuscules en haut du bloc, exécuter.

Le script crée la fiche racine, accorde le super admin, lie le compte à la
fiche, et refuse de s'exécuter deux fois. Les super admins suivants se nomment
depuis **Paramètres → Super admins**.

### 6. Lancer

```bash
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

---

## Comment ça marche

### Le modèle de délégation

Trois fonctions SQL portent **toute** l'autorisation — il n'y a aucun test de
rôle codé en dur dans l'application :

| Fonction | Rôle |
|---|---|
| `is_in_scope(scope, target)` | `target` est-il `scope` ou l'un de ses descendants ? |
| `can_manage_person(target)` | l'utilisateur courant peut-il éditer cette fiche ? |
| `get_my_manageable_person_ids()` | toutes les fiches éditables — sert à l'UI |

Une ligne dans `permissions` suffit à déléguer :

```
super admin        → is_super_admin = true          → tout l'arbre
délégué (Awa)      → scope_person_id = <Awa>        → Awa + toute sa descendance
délégué (Kofi)     → scope_person_id = <Kofi>       → Kofi + toute sa descendance
```

Awa peut créer la ligne de Kofi parce que `can_manage_person(Kofi)` est vrai.
La cascade fonctionne sans une ligne de code supplémentaire : **c'est de la
donnée, pas du code**.

### Ce qu'un super admin peut faire de plus

`can_manage_person` renvoie `true` sur **toute** personne pour un super admin.
Concrètement, lui seul peut :

| Action | Super admin | Délégué |
|---|---|---|
| Ajouter un enfant, un conjoint | ✅ | ✅ dans sa branche |
| **Ajouter un parent** (remonter d'une génération) | ✅ | ❌ |
| **Créer une fiche détachée**, reliée à personne | ✅ | ❌ |
| Relier deux fiches existantes quelconques | ✅ | ❌ sauf dans sa branche |
| Modifier / supprimer n'importe quelle fiche | ✅ | ❌ |

Il peut donc saisir des **réseaux entiers non connectés** — une belle-famille,
une branche dont on n'a pas encore trouvé le rattachement — puis les relier
plus tard. L'arbre affiche chaque groupe détaché comme une racine distincte.

Les deux restrictions du délégué ne sont pas des oublis : le périmètre ne peut
que **se rétrécir en descendant**. Ajouter un parent ou créer une fiche
détachée créerait une personne hors de son périmètre, que la policy sur
`relationships` refuse (`can_manage_person(person_id)` sur le futur parent).

### Les trois clients Supabase

| Client | Clé | Usage |
|---|---|---|
| `lib/supabase/browser.ts` | anon | composants client (lecture, mot de passe) |
| `lib/supabase/server.ts` | anon + cookie de session | **toutes** les écritures, via Server Actions |
| `lib/supabase/admin.ts` | `service_role` | uniquement `app/actions/access.ts` (création de compte auth) |

La clé `service_role` n'est lue nulle part ailleurs, et `admin.ts` importe
`server-only` pour que le build échoue si ce module atterrit un jour dans un
bundle client.

### Super admins

Le **premier** super admin se crée à la main en base — aucune UI ne peut le
faire, aucune policy RLS n'autorise d'insérer `is_super_admin = true`.

Ensuite, **Paramètres → Super admins** permet à un super admin d'en nommer
d'autres parmi les membres qui ont déjà un compte, et de leur retirer ce statut.
Ce chemin passe par deux fonctions `security definer` dédiées,
`promote_to_super_admin()` et `revoke_super_admin()` : une porte unique,
journalisée par le trigger d'audit, plutôt qu'une règle diffuse dans les policies.

On ne peut pas retirer son propre statut — c'est ce qui garantit qu'il reste
toujours au moins un super admin.

### Création d'un accès

Sur la fiche d'un descendant → **Gérer les accès** → email (ou identifiant
`prenom.nom@famille.local`) + mot de passe temporaire lisible (3 mots + 2
chiffres). Aucun email n'est envoyé : les identifiants s'affichent **une seule
fois**, à transmettre de vive voix, par SMS ou WhatsApp.

À la première connexion, une bannière **non bloquante** suggère de changer le
mot de passe. Elle se ferme, et c'est tout — aucun écran n'est imposé.

---

## Structure

```
app/
  (auth)/login/            connexion email + mot de passe, pas d'OTP
  (app)/arbre/             vue globale de l'arbre
  (app)/personne/[id]/     fiche + édition conditionnelle
  (app)/personne/[id]/acces/  délégations de la branche
  (app)/personne/nouveau/  création rattachée (enfant / conjoint / parent)
  (app)/parametres/        mot de passe, périmètre de droits
  (app)/recherche/         recherche par nom ou lieu
  actions/                 person.ts · access.ts · auth.ts (Server Actions)
lib/
  supabase/                browser · server · admin · proxy-session
  permissions.ts           helpers autour des RPC d'autorisation
  tree.ts                  graphe + mise en forêt de l'arbre
  format.ts · password.ts
components/
  tree/ · person/ · access/ · auth/ · layout/ · ui/
proxy.ts                   rafraîchit la session à chaque requête
supabase/migrations/       une migration SQL par changement de schéma
scripts/                   bootstrap-super-admin.sql
docs/                      spécification technique
```

---

## Avancement

| Phase | État |
|---|---|
| 1 — schéma, RLS, fonctions, login, paramètres | ✅ |
| 2 — CRUD personnes / relations, photo | ✅ |
| 3 — visualisation de l'arbre | ✅ |
| 4 — délégation (créer / révoquer un accès) | ✅ |
| 5 — recherche, export imprimable, audit log | ✅ |

L'export se fait par l'impression du navigateur (« Imprimer / PDF ») : une
feuille de style dédiée masque la navigation et les actions.

L'`audit_log` est alimenté par trigger sur `persons`, `relationships` et
`permissions` ; sa lecture est réservée au super admin. Aucune UI ne l'expose
encore — les requêtes se font pour l'instant dans le SQL editor.
