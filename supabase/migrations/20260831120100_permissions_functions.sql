-- =============================================================================
-- Fonctions du modèle de permission récursif
-- Voir docs/arbre-genealogique-spec.md §3
--
-- ATTENTION : ces trois fonctions sont `security definer` — elles contournent
-- RLS par nature. Toute modification doit être relue avec attention (CLAUDE.md).
--
-- Note : on utilise `union` (et non `union all`) dans les CTE récursives.
-- La déduplication garantit la terminaison même si les données contiennent
-- un cycle (une personne devenue par erreur son propre ancêtre).
-- =============================================================================

-- 3.1 target_person_id fait-il partie de la sous-branche enracinée en scope_person_id ?
create or replace function is_in_scope(scope_person_id uuid, target_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with recursive descendants as (
    select scope_person_id as id
    union
    select r.related_person_id
    from relationships r
    join descendants d on r.person_id = d.id
    where r.type = 'parent'
  )
  select exists (select 1 from descendants where id = target_person_id);
$$;

-- 3.2 L'utilisateur courant peut-il gérer cette personne ?
-- security definer : lit `permissions` sans déclencher une boucle de RLS.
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

-- L'utilisateur courant est-il super admin ?
-- Nécessaire pour la policy SELECT sur `permissions` : y référencer `permissions`
-- directement provoquerait une récursion infinie de RLS.
create or replace function current_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from permissions p
    where p.user_id = auth.uid() and p.is_super_admin
  );
$$;

-- §5 Vue « qui puis-je gérer » — utilisée par l'UI pour n'afficher les actions
-- d'édition que là où c'est pertinent.
create or replace function get_my_manageable_person_ids()
returns table(person_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  with recursive my_scopes as (
    select p.scope_person_id, p.is_super_admin
    from permissions p
    where p.user_id = auth.uid()
  ),
  descendants as (
    select p.id
    from persons p
    where exists (
      select 1 from my_scopes s
      where s.is_super_admin or p.id = s.scope_person_id
    )
    union
    select r.related_person_id
    from relationships r
    join descendants d on r.person_id = d.id
    where r.type = 'parent'
  )
  select id from descendants;
$$;

grant execute on function is_in_scope(uuid, uuid) to authenticated;
grant execute on function can_manage_person(uuid) to authenticated;
grant execute on function current_user_is_super_admin() to authenticated;
grant execute on function get_my_manageable_person_ids() to authenticated;
