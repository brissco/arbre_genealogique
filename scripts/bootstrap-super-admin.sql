-- =============================================================================
-- Création du TOUT PREMIER super admin — à exécuter UNE SEULE FOIS, à la main,
-- dans le SQL editor de Supabase.
--
-- Aucune policy ne permet de créer `is_super_admin = true` depuis l'app :
-- c'est voulu, ne pas contourner (règle d'or n°6, CLAUDE.md).
--
-- PRÉREQUIS : le compte auth existe déjà.
--   Dashboard → Authentication → Users → « Add user » → « Create new user »
--   → email + mot de passe, « Auto Confirm User » COCHÉ.
--   (L'auto-inscription étant désactivée, c'est le seul moyen de créer ce
--   premier compte.)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Remplace les TROIS valeurs en majuscules, puis exécute tout le bloc.
-- Il crée la fiche racine, accorde le super admin, et lie le compte à la fiche.
-- -----------------------------------------------------------------------------

do $$
declare
  -- ↓↓↓ À REMPLACER ↓↓↓
  v_email      text := 'ngatchabrice03@gmail.com';
  v_first_name text := 'brice';
  v_last_name  text := 'ngatcha';
  -- ↑↑↑ À REMPLACER ↑↑↑

  v_user_id   uuid;
  v_person_id uuid;
begin
  select id into v_user_id from auth.users where email = lower(v_email);

  if v_user_id is null then
    raise exception
      'Aucun compte auth avec l''email %. Crée-le d''abord dans Authentication → Users.',
      v_email;
  end if;

  if exists (select 1 from permissions where user_id = v_user_id) then
    raise exception 'Ce compte a déjà une permission — le bootstrap a déjà été fait.';
  end if;

  -- 1. La fiche racine de l'arbre
  insert into persons (first_name, last_name, created_by)
  values (v_first_name, nullif(v_last_name, ''), v_user_id)
  returning id into v_person_id;

  -- 2. Le super admin. `scope_person_id` est ignoré quand is_super_admin = true,
  --    mais la colonne est NOT NULL : on y met sa propre fiche, c'est le plus lisible.
  insert into permissions (user_id, scope_person_id, is_super_admin)
  values (v_user_id, v_person_id, true);

  -- 3. Le lien compte ↔ fiche. `password_set_by_admin = false` : tu as choisi
  --    ton mot de passe toi-même, pas de bannière de suggestion.
  insert into user_person_link (user_id, person_id, password_set_by_admin)
  values (v_user_id, v_person_id, false);

  raise notice 'Super admin configuré. Compte % → personne %', v_user_id, v_person_id;
end
$$;

-- -----------------------------------------------------------------------------
-- Vérification — doit renvoyer exactement une ligne, is_super_admin = true
-- -----------------------------------------------------------------------------
select
  u.email,
  p.is_super_admin,
  per.first_name,
  per.last_name,
  (l.user_id is not null) as fiche_liee
from permissions p
join auth.users u on u.id = p.user_id
left join persons per on per.id = p.scope_person_id
left join user_person_link l on l.user_id = p.user_id
where p.is_super_admin;
