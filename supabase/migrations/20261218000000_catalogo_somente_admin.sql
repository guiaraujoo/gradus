-- =============================================================================
-- Gradus — catálogo de exercícios gerenciado apenas pela administração (F14)
--
-- A F03 (exercícios personalizados criados pelo usuário) foi descartada.
-- A partir daqui, só administradores cadastram, editam e removem exercícios.
-- Usuários apenas consultam o catálogo e o usam em seus treinos.
-- =============================================================================

drop policy if exists "Ver exercícios: catálogo geral e próprios" on public.exercises;
drop policy if exists "Criar exercício: próprio ou catálogo (admin)" on public.exercises;
drop policy if exists "Editar exercício: próprio ou catálogo (admin)" on public.exercises;
drop policy if exists "Excluir exercício: próprio ou catálogo (admin)" on public.exercises;

-- Exercícios arquivados continuam visíveis: o histórico precisa do nome deles.
create policy "Usuários logados veem o catálogo"
  on public.exercises for select to authenticated
  using (owner_id is null);

create policy "Admin cadastra exercícios"
  on public.exercises for insert to authenticated
  with check (owner_id is null and (select public.is_admin()));

create policy "Admin edita exercícios"
  on public.exercises for update to authenticated
  using (owner_id is null and (select public.is_admin()))
  with check (owner_id is null and (select public.is_admin()));

create policy "Admin exclui exercícios"
  on public.exercises for delete to authenticated
  using (owner_id is null and (select public.is_admin()));

comment on column public.exercises.owner_id is
  'Reservado. Exercícios personalizados (F03) foram descartados: o catálogo é só da administração (F14).';
comment on column public.exercises.archived_at is
  'Preenchido quando o admin remove um exercício que já foi usado em treinos: some do catálogo, mas o histórico continua.';
