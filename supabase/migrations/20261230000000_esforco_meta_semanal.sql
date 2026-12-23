-- =============================================================================
-- Gradus — esforço da série e meta semanal
--
-- 1. Esforço: quantas repetições ainda sairiam ao fim da série (0 = no limite,
--    3 = três ou mais). Opcional. Junto com a meta de repetições do treino, é
--    usado para sugerir quando subir a carga.
-- 2. Meta semanal: quantos dias por semana o usuário quer treinar (opcional).
--    A tela de Início mostra o progresso e as semanas seguidas batendo a meta.
-- =============================================================================

alter table public.session_sets
  add column reps_in_reserve smallint
  check (reps_in_reserve between 0 and 3);

comment on column public.session_sets.reps_in_reserve is
  'Repetições que ainda sairiam ao fim da série: 0 a 2, ou 3 = três ou mais (null = não informado).';

alter table public.profiles
  add column weekly_goal_days smallint
  check (weekly_goal_days between 1 and 7);

comment on column public.profiles.weekly_goal_days is
  'Meta de dias de treino por semana, de 1 a 7 (null = sem meta).';

-- O usuário só pode alterar colunas liberadas uma a uma (ver schema inicial).
grant update (weekly_goal_days) on public.profiles to authenticated;
