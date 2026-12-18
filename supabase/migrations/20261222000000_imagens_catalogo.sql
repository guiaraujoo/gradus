-- =============================================================================
-- Gradus — fotos de exercícios e máquinas do catálogo
--
-- Cada exercício e cada máquina pode ter uma foto. O banco guarda só o caminho
-- do arquivo dentro do bucket "catalogo" (não a URL completa): assim a mesma
-- linha funciona em qualquer ambiente e a URL é montada pelo front-end.
--
-- Arquivos no bucket (sempre WebP, gerados pelo servidor):
--   exercicios/<id do exercício>/<uuid>.webp        foto (até 1200 px)
--   exercicios/<id do exercício>/<uuid>_thumb.webp  miniatura quadrada (256 px)
--   maquinas/<id da máquina>/<uuid>.webp            idem para máquinas
--
-- Sem foto, image_path fica null e tudo funciona como antes.
-- =============================================================================

alter table public.exercises add column image_path text;
alter table public.machines add column image_path text;

-- O caminho precisa estar na pasta do próprio registro e ter o formato gerado
-- pelo servidor: impede apontar um exercício para a foto de outro.
alter table public.exercises
  add constraint exercises_image_path_format
  check (image_path ~ ('^exercicios/' || id::text || '/[0-9a-f-]{36}\.webp$'));

alter table public.machines
  add constraint machines_image_path_format
  check (image_path ~ ('^maquinas/' || id::text || '/[0-9a-f-]{36}\.webp$'));

comment on column public.exercises.image_path is
  'Caminho da foto no bucket "catalogo" (null = sem foto). A miniatura fica no mesmo caminho com sufixo _thumb.';
comment on column public.machines.image_path is
  'Caminho da foto no bucket "catalogo" (null = sem foto). A miniatura fica no mesmo caminho com sufixo _thumb.';

-- -----------------------------------------------------------------------------
-- Bucket público: as fotos do catálogo não são sigilosas e a URL pública pode
-- ser cacheada pela CDN do Supabase. Só aceita WebP de até 1 MB: o servidor
-- converte e reduz toda foto antes de enviar, então nada maior chega aqui.
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 1048576, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública não precisa de política (bucket público). Escrita: só admin,
-- e só nas pastas do catálogo. O Storage exige SELECT para remover arquivos.
create policy "Admin vê arquivos do catálogo"
  on storage.objects for select to authenticated
  using (bucket_id = 'catalogo' and (select public.is_admin()));

create policy "Admin envia fotos do catálogo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'catalogo'
    and (storage.foldername(name))[1] in ('exercicios', 'maquinas')
    and (select public.is_admin())
  );

create policy "Admin remove fotos do catálogo"
  on storage.objects for delete to authenticated
  using (bucket_id = 'catalogo' and (select public.is_admin()));
