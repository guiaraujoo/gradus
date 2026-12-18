-- =============================================================================
-- Gradus — meta de peso corporal
--
-- Cada usuário pode definir um peso que quer alcançar (opcional). A tela de
-- peso mostra quanto falta e o progresso desde a primeira pesagem.
-- =============================================================================

alter table public.profiles
  add column weight_goal_kg numeric(5, 2)
  check (weight_goal_kg between 20 and 400);

comment on column public.profiles.weight_goal_kg is
  'Meta de peso corporal em kg (null = sem meta).';

-- O usuário só pode alterar colunas liberadas uma a uma (ver schema inicial).
grant update (weight_goal_kg) on public.profiles to authenticated;
