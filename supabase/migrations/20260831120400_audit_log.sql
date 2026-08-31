-- =============================================================================
-- audit_log — historique des modifications (spec §8.2, phase 5)
-- Alimenté par un trigger générique ; jamais écrit depuis l'app.
-- =============================================================================

create table if not exists audit_log (
  id bigserial primary key,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  actor_id uuid,
  changes jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_record_id_idx on audit_log (record_id, created_at desc);
create index if not exists audit_log_created_at_idx on audit_log (created_at desc);

create or replace function log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id uuid;
  v_changes jsonb;
begin
  if tg_op = 'DELETE' then
    v_record_id := old.id;
    v_changes := to_jsonb(old);
  else
    v_record_id := new.id;
    if tg_op = 'UPDATE' then
      -- ne garder que les colonnes qui ont réellement changé
      select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
        into v_changes
        from jsonb_each(to_jsonb(new))
       where to_jsonb(old) -> key is distinct from value;
    else
      v_changes := to_jsonb(new);
    end if;
  end if;

  insert into audit_log (table_name, record_id, action, actor_id, changes)
  values (tg_table_name, v_record_id, tg_op, auth.uid(), v_changes);

  return null;
end;
$$;

drop trigger if exists persons_audit on persons;
create trigger persons_audit
  after insert or update or delete on persons
  for each row execute function log_audit_event();

drop trigger if exists relationships_audit on relationships;
create trigger relationships_audit
  after insert or update or delete on relationships
  for each row execute function log_audit_event();

drop trigger if exists permissions_audit on permissions;
create trigger permissions_audit
  after insert or update or delete on permissions
  for each row execute function log_audit_event();

-- RLS : lecture réservée au super admin (l'historique révèle des changements
-- sur toute la famille, pas seulement sur la branche de l'appelant).
alter table audit_log enable row level security;

drop policy if exists "audit lisible par le super admin" on audit_log;
create policy "audit lisible par le super admin" on audit_log
  for select to authenticated using (current_user_is_super_admin());
