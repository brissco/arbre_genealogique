-- =============================================================================
-- Durcissement : retirer l'EXECUTE accordé par défaut à PUBLIC
--
-- Postgres accorde EXECUTE à PUBLIC sur toute nouvelle fonction ; un
-- `grant execute ... to authenticated` ne l'annule pas. Ces quatre fonctions
-- étant `security definer`, elles lisent `relationships` et `permissions` en
-- contournant la RLS — un appelant anonyme muni de la clé publique pouvait
-- donc sonder `is_in_scope(a, b)` pour deux uuid arbitraires.
--
-- Après cette migration, seuls `authenticated` et `service_role` peuvent les
-- appeler. L'app n'appelle ces RPC qu'avec une session utilisateur : rien ne
-- change côté fonctionnel.
-- =============================================================================

revoke execute on function is_in_scope(uuid, uuid) from public;
revoke execute on function can_manage_person(uuid) from public;
revoke execute on function current_user_is_super_admin() from public;
revoke execute on function get_my_manageable_person_ids() from public;

grant execute on function is_in_scope(uuid, uuid) to authenticated, service_role;
grant execute on function can_manage_person(uuid) to authenticated, service_role;
grant execute on function current_user_is_super_admin() to authenticated, service_role;
grant execute on function get_my_manageable_person_ids() to authenticated, service_role;

-- Les fonctions de trigger n'ont jamais à être appelées directement.
revoke execute on function log_audit_event() from public;
revoke execute on function set_updated_at() from public;
