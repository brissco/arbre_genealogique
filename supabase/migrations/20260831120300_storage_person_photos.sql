-- =============================================================================
-- Storage : bucket des photos de personnes
-- Voir docs/arbre-genealogique-spec.md §6
-- Chemin imposé : person-photos/<person_id>/<fichier>
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('person-photos', 'person-photos', true)
on conflict (id) do update set public = true;

-- Lecture publique : cohérent avec « arbre visible par tous »
drop policy if exists "photos lisibles par tous" on storage.objects;
create policy "photos lisibles par tous"
on storage.objects for select
using (bucket_id = 'person-photos');

-- Écriture : uniquement sur une personne que l'appelant gère.
-- Le premier segment du chemin doit être un uuid de personne gérée.
drop policy if exists "upload photo si gestion autorisee" on storage.objects;
create policy "upload photo si gestion autorisee"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'person-photos'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and can_manage_person(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "remplacer photo si gestion autorisee" on storage.objects;
create policy "remplacer photo si gestion autorisee"
on storage.objects for update to authenticated
using (
  bucket_id = 'person-photos'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and can_manage_person(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'person-photos'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and can_manage_person(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "supprimer photo si gestion autorisee" on storage.objects;
create policy "supprimer photo si gestion autorisee"
on storage.objects for delete to authenticated
using (
  bucket_id = 'person-photos'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and can_manage_person(((storage.foldername(name))[1])::uuid)
);
