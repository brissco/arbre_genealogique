-- =============================================================================
-- Arbre généalogique familial — schéma initial
-- persons / relationships / permissions / user_person_link
-- Voir docs/arbre-genealogique-spec.md §2
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 2.1 persons — les nœuds de l'arbre (avec ou sans compte utilisateur)
-- -----------------------------------------------------------------------------
create table if not exists persons (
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
  updated_at timestamptz not null default now(),
  constraint persons_death_after_birth check (
    birth_date is null or death_date is null or death_date >= birth_date
  )
);

create index if not exists persons_last_name_idx on persons (last_name);
create index if not exists persons_created_by_idx on persons (created_by);

-- -----------------------------------------------------------------------------
-- 2.2 relationships — arêtes typées (pas de father_id/mother_id, cf. CLAUDE.md §7)
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'relationship_type') then
    create type relationship_type as enum ('parent', 'spouse');
  end if;
end
$$;

create table if not exists relationships (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references persons(id) on delete cascade,
  related_person_id uuid not null references persons(id) on delete cascade,
  type relationship_type not null,
  -- 'parent' : person_id EST LE PARENT de related_person_id
  -- 'spouse' : relation symétrique, une seule ligne (symétrie gérée en lecture)
  marriage_date date,
  created_at timestamptz not null default now(),
  unique (person_id, related_person_id, type),
  constraint relationships_no_self_link check (person_id <> related_person_id)
);

create index if not exists relationships_person_id_idx on relationships (person_id);
create index if not exists relationships_related_person_id_idx on relationships (related_person_id);
create index if not exists relationships_type_idx on relationships (type);

-- -----------------------------------------------------------------------------
-- 2.3 permissions — cœur de la délégation récursive
-- -----------------------------------------------------------------------------
create table if not exists permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope_person_id uuid not null references persons(id) on delete cascade,
  -- l'utilisateur gère scope_person_id ET toute sa descendance
  granted_by uuid references auth.users(id),
  is_super_admin boolean not null default false,
  -- si is_super_admin = true, scope_person_id est ignoré (accès à tout l'arbre)
  created_at timestamptz not null default now(),
  unique (user_id, scope_person_id)
);

create index if not exists permissions_user_id_idx on permissions (user_id);
create index if not exists permissions_scope_person_id_idx on permissions (scope_person_id);

-- -----------------------------------------------------------------------------
-- 2.4 user_person_link — quel compte correspond à quelle fiche
-- -----------------------------------------------------------------------------
create table if not exists user_person_link (
  user_id uuid primary key references auth.users(id) on delete cascade,
  person_id uuid not null references persons(id) on delete cascade,
  password_set_by_admin boolean not null default true
);

create index if not exists user_person_link_person_id_idx on user_person_link (person_id);

-- -----------------------------------------------------------------------------
-- updated_at automatique
-- -----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists persons_set_updated_at on persons;
create trigger persons_set_updated_at
  before update on persons
  for each row execute function set_updated_at();
