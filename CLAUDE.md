# CLAUDE.md

Contexte de projet pour Claude Code. À placer à la racine du repo. Ce fichier est chargé automatiquement à chaque session : il doit rester court et n'expliquer que ce qui n'est pas évident en lisant le code — pas dupliquer la doc.

## Le projet

Application d'arbre généalogique familial. Un super admin enregistre les informations de la famille et peut déléguer à un descendant le droit de renseigner **sa propre branche** (ses descendants). Ce descendant peut à son tour re-déléguer à l'un des siens, récursivement, sans limite de profondeur.

Spec complète (schéma, RLS, flux d'auth, architecture) : `docs/arbre-genealogique-spec.md`. **Lire ce document avant toute modification touchant le modèle de données ou les permissions** — ne pas réinventer le modèle depuis ce fichier seul.

## Stack

- Next.js (App Router) + TypeScript strict
- Supabase : Postgres + RLS, Auth, Storage
- `@supabase/ssr` pour les clients server/browser (jamais `@supabase/auth-helpers-*`, déprécié)
- Déploiement Vercel

## Règles d'or — ne jamais casser ça

1. **La clé `service role` Supabase n'est utilisée que dans `lib/supabase/admin.ts`**, appelée uniquement depuis la Server Action de création de compte (`app/actions/access.ts`). Jamais dans un composant client, jamais loguée, jamais dans une variable `NEXT_PUBLIC_*`.
2. **Le modèle de permission est récursif par construction** (table `permissions` + fonction `is_in_scope`). Ne jamais ajouter de check de rôle codé en dur (`if role === 'manager'`) dans l'app : toute autorisation passe par la fonction SQL `can_manage_person(person_id)`, appelée en RLS et via `supabase.rpc()` côté app. Si un besoin d'autorisation ne rentre pas dans ce modèle, on en discute avant de coder un cas particulier.
3. **RLS d'abord.** Toute nouvelle table sur des données de famille doit avoir RLS activé dès sa création, jamais désactivé "temporairement pour tester".
4. **Pas d'auto-inscription, pas d'OTP, pas de lien magique.** Les comptes descendants sont créés uniquement via la Server Action admin (voir §Auth). Connexion = email + mot de passe uniquement, à toutes les étapes (création de compte, login, changement de mot de passe). Ne pas activer Magic Link / Email OTP dans les paramètres Supabase Auth, ne pas ajouter de flow "sign up" public.
5. **Le changement de mot de passe n'est jamais obligatoire.** `password_set_by_admin` sert uniquement à afficher une suggestion non bloquante, une fois. Ne pas router de force vers un écran de changement de mot de passe après la première connexion.
6. **Le premier super admin est créé à la main en base** (`scripts/bootstrap-super-admin.sql`), jamais via l'UI. Un super admin déjà en place peut en nommer d'autres, mais **uniquement** par la fonction `promote_to_super_admin()` — aucune policy RLS n'autorise d'insérer `is_super_admin = true` : la policy `deleguer dans sa branche` garde son `not is_super_admin`. Ne pas ouvrir cette porte dans les policies « pour simplifier » : une fonction `security definer` unique et journalisée est plus facile à auditer qu'une règle diffuse. Retrait par `revoke_super_admin()`, qui interdit de se retirer soi-même — c'est ce qui garantit qu'il reste toujours au moins un super admin.
7. **Relations = table d'arêtes typées** (`relationships`, type `parent`/`spouse`), pas de colonnes `father_id`/`mother_id` sur `persons`. Ne pas réintroduire ce raccourci même si ça semble plus simple pour un formulaire.

## Structure

```
app/
  (auth)/login                  → email + mot de passe uniquement, pas d'OTP
  (app)/arbre, personne/[id], personne/[id]/acces, personne/nouveau, parametres, recherche
  actions/person.ts, access.ts, auth.ts
lib/supabase/browser.ts, server.ts, admin.ts, proxy-session.ts
lib/permissions.ts, tree.ts, format.ts, password.ts
components/tree/, person/, access/, auth/, layout/, ui/
proxy.ts                      → rafraîchit la session à chaque requête (Next 16 ; ex-middleware.ts)
supabase/migrations/          → une migration SQL par changement de schéma, jamais d'édit direct en prod
scripts/bootstrap-super-admin.sql
docs/arbre-genealogique-spec.md
```

Deux écarts assumés par rapport à la spec :

- **`current_user_is_super_admin()`** (migration `..._permissions_functions.sql`) :
  la policy SELECT décrite dans la spec référence `permissions` depuis une policy
  **sur** `permissions` → récursion infinie de RLS. Cette fonction `security
  definer` casse la boucle sans changer la sémantique.
- **Rendu de l'arbre écrit à la main** (`lib/tree.ts` + `components/tree/`) plutôt
  que `react-family-tree` : arbre indenté repliable, zéro dépendance, lisible sur
  mobile. Un conjoint n'est fusionné dans la carte de son époux/épouse que s'il
  n'a pas d'ascendance connue — sinon il garde sa place dans sa propre lignée,
  pour ne jamais détacher une branche entière.

## Base de données / migrations

- Toute évolution de schéma passe par `npx supabase migration new <nom>` + SQL versionné, jamais de modification manuelle en prod via le dashboard.
- Après une migration touchant le schéma public, régénérer les types : `npx supabase gen types typescript --local > lib/database.types.ts`.
- Les fonctions `is_in_scope`, `can_manage_person`, `get_my_manageable_person_ids` sont `security definer` — toute modification doit être relue avec attention (elles contournent RLS par nature).
- **Toute nouvelle fonction `security definer` doit être suivie d'un `revoke execute … from public`** puis d'un `grant … to authenticated, service_role`. Postgres accorde `EXECUTE` à `PUBLIC` par défaut : sans le `revoke`, la fonction est appelable avec la seule clé publique, donc depuis n'importe quel navigateur. Modèle : `..._restrict_function_grants.sql`.

## Commandes

```bash
npm run dev
npm run build
npm run lint
npx supabase start              # Postgres local
npx supabase db reset           # rejoue toutes les migrations en local
npx supabase migration new nom
npx supabase gen types typescript --local > lib/database.types.ts
```

## Conventions de code

- Toutes les écritures (create/update person, delegation) passent par des **Server Actions**, jamais d'appel Supabase en écriture direct depuis un Client Component.
- Le client Supabase côté Server Action/Route Handler porte la session de l'utilisateur réel (`lib/supabase/server.ts`) — ne pas basculer sur `admin.ts` par facilité, sinon on perd la protection RLS et l'audit de qui a fait quoi.
- Textes UI en français ; noms de tables, colonnes, fonctions et variables en anglais.
- Un composant qui affiche une action d'édition doit vérifier le droit via `get_my_manageable_person_ids()` (ou une prop dérivée côté serveur) — ne pas se fier uniquement au fait que la requête d'écriture échouera silencieusement côté RLS pour cacher un bouton.

## État d'avancement

- [x] Phase 1 — schéma, RLS, fonctions, login (email + mot de passe, sans OTP), paramètres pour changement de mot de passe optionnel
- [x] Phase 2 — CRUD personnes/relations, upload photo
- [x] Phase 3 — visualisation de l'arbre
- [x] Phase 4 — UI de délégation (créer/révoquer un accès)
- [x] Phase 5 — recherche, export imprimable, audit log (table + triggers ; pas encore d'UI de consultation)

Reste à faire côté infra, pas côté code : `supabase db push` sur le projet
distant, `SUPABASE_SERVICE_ROLE_KEY` dans `.env.local`, et la création du
premier super admin (`scripts/bootstrap-super-admin.sql`).

Mettre à jour cette liste au fil de l'avancement plutôt que de la laisser se désynchroniser du code.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
