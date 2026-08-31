-- =============================================================================
-- Nomination / retrait d'un super admin par un super admin déjà en place
--
-- La règle d'or n°6 tient toujours : aucune policy RLS ne permet d'insérer
-- `is_super_admin = true`. La policy « deleguer dans sa branche » garde son
-- `not is_super_admin` — un délégué ne peut toujours pas s'auto-promouvoir,
-- ni promouvoir qui que ce soit.
--
-- Le seul chemin est `promote_to_super_admin()`, `security definer`, qui
-- vérifie explicitement que l'appelant est déjà super admin. Une seule porte,
-- au lieu d'une règle diffuse dans les policies. Les deux fonctions écrivent
-- dans `permissions`, donc le trigger d'audit les journalise.
--
-- Invariant : il reste toujours au moins un super admin. Garanti par
-- `target_user_id = auth.uid()` interdit au retrait — on ne peut retirer que
-- quelqu'un d'autre, donc jamais le dernier.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Nommer un super admin
-- -----------------------------------------------------------------------------
create or replace function promote_to_super_admin(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_person_id uuid;
begin
  if not current_user_is_super_admin() then
    raise exception 'Seul un super admin peut nommer un super admin.'
      using errcode = '42501';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'Tu es déjà super admin.'
      using errcode = '42501';
  end if;

  -- Le compte doit avoir une fiche dans l'arbre : `scope_person_id` est ignoré
  -- pour un super admin, mais la colonne est NOT NULL, et l'UI a besoin d'un
  -- nom à afficher en face de chaque super admin.
  select person_id into v_person_id
  from user_person_link
  where user_id = target_user_id;

  if v_person_id is null then
    raise exception 'Ce compte n''est lié à aucune fiche de l''arbre.'
      using errcode = '22023';
  end if;

  -- La personne a déjà, en général, une ligne de délégation sur sa propre
  -- branche : la contrainte unique (user_id, scope_person_id) impose de la
  -- promouvoir plutôt que d'en insérer une seconde.
  insert into permissions (user_id, scope_person_id, granted_by, is_super_admin)
  values (target_user_id, v_person_id, auth.uid(), true)
  on conflict (user_id, scope_person_id)
  do update set is_super_admin = true, granted_by = auth.uid();
end;
$$;

-- -----------------------------------------------------------------------------
-- Retirer le statut de super admin
-- -----------------------------------------------------------------------------
create or replace function revoke_super_admin(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not current_user_is_super_admin() then
    raise exception 'Seul un super admin peut retirer ce statut.'
      using errcode = '42501';
  end if;

  if target_user_id = auth.uid() then
    raise exception
      'Tu ne peux pas retirer ton propre statut — demande-le à un autre super admin.'
      using errcode = '42501';
  end if;

  -- Rétrogradation plutôt que suppression : la personne redevient déléguée de
  -- sa propre branche, elle ne perd pas tout d'un coup.
  update permissions
  set is_super_admin = false,
      granted_by = auth.uid()
  where user_id = target_user_id
    and is_super_admin;
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution (cf. CLAUDE.md § Base de données : le revoke est
-- obligatoire, Postgres accorde EXECUTE à PUBLIC par défaut)
-- -----------------------------------------------------------------------------
revoke execute on function promote_to_super_admin(uuid) from public;
revoke execute on function revoke_super_admin(uuid) from public;

grant execute on function promote_to_super_admin(uuid) to authenticated, service_role;
grant execute on function revoke_super_admin(uuid) to authenticated, service_role;
