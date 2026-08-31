-- =============================================================================
-- RLS : lecture ouverte à tout membre connecté, écriture restreinte à sa branche
-- Voir docs/arbre-genealogique-spec.md §3.3
--
-- `to authenticated` remplace le `auth.role() = 'authenticated'` de la spec :
-- sémantique identique (anon exclu), évalué une seule fois par requête.
-- =============================================================================

alter table persons            enable row level security;
alter table relationships      enable row level security;
alter table permissions        enable row level security;
alter table user_person_link   enable row level security;

-- -----------------------------------------------------------------------------
-- persons
-- -----------------------------------------------------------------------------
drop policy if exists "lecture arbre entier" on persons;
create policy "lecture arbre entier" on persons
  for select to authenticated using (true);

drop policy if exists "creer un descendant" on persons;
create policy "creer un descendant" on persons
  for insert to authenticated with check (true);
  -- Le rattachement (relationship parent -> enfant) est contrôlé par la policy
  -- sur `relationships` : une fiche orpheline ne donne aucun droit tant qu'elle
  -- n'est pas rattachée dans une branche que l'appelant gère.

drop policy if exists "modifier sa branche" on persons;
create policy "modifier sa branche" on persons
  for update to authenticated
  using (can_manage_person(id))
  with check (can_manage_person(id));

drop policy if exists "supprimer dans sa branche" on persons;
create policy "supprimer dans sa branche" on persons
  for delete to authenticated using (can_manage_person(id));

-- -----------------------------------------------------------------------------
-- relationships
-- -----------------------------------------------------------------------------
drop policy if exists "lecture relations" on relationships;
create policy "lecture relations" on relationships
  for select to authenticated using (true);

drop policy if exists "rattacher un descendant" on relationships;
create policy "rattacher un descendant" on relationships
  for insert to authenticated with check (can_manage_person(person_id));
  -- 'parent'  : person_id est le parent -> il faut gérer le parent
  -- 'spouse'  : il faut gérer l'un des deux (person_id, choisi côté app)

drop policy if exists "modifier une relation" on relationships;
create policy "modifier une relation" on relationships
  for update to authenticated
  using (can_manage_person(person_id))
  with check (can_manage_person(person_id));

drop policy if exists "supprimer une relation" on relationships;
create policy "supprimer une relation" on relationships
  for delete to authenticated using (can_manage_person(person_id));

-- -----------------------------------------------------------------------------
-- permissions : on ne délègue que DANS sa sous-branche, jamais de super admin
-- -----------------------------------------------------------------------------
drop policy if exists "voir les delegations de sa branche" on permissions;
create policy "voir les delegations de sa branche" on permissions
  for select to authenticated using (
    current_user_is_super_admin()
    or user_id = auth.uid()
    or can_manage_person(scope_person_id)
  );

drop policy if exists "deleguer dans sa branche" on permissions;
create policy "deleguer dans sa branche" on permissions
  for insert to authenticated with check (
    not is_super_admin           -- seul un accès service role crée un super admin
    and can_manage_person(scope_person_id)
  );

drop policy if exists "revoquer une delegation de sa branche" on permissions;
create policy "revoquer une delegation de sa branche" on permissions
  for delete to authenticated using (
    not is_super_admin           -- un super admin ne se révoque pas depuis l'app
    and can_manage_person(scope_person_id)
  );

-- -----------------------------------------------------------------------------
-- user_person_link
-- -----------------------------------------------------------------------------
drop policy if exists "lecture des liens compte-fiche" on user_person_link;
create policy "lecture des liens compte-fiche" on user_person_link
  for select to authenticated using (true);

drop policy if exists "lier un compte dans sa branche" on user_person_link;
create policy "lier un compte dans sa branche" on user_person_link
  for insert to authenticated with check (can_manage_person(person_id));

drop policy if exists "modifier son propre lien" on user_person_link;
create policy "modifier son propre lien" on user_person_link
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
  -- sert uniquement à passer password_set_by_admin à false une fois la bannière
  -- fermée ou le mot de passe changé

drop policy if exists "delier un compte de sa branche" on user_person_link;
create policy "delier un compte de sa branche" on user_person_link
  for delete to authenticated using (can_manage_person(person_id));
