-- =============================================================================
-- Gradus — prazo da meta de peso
--
-- Data opcional até quando o usuário quer alcançar a meta de peso. Com ela, a
-- tela de peso mostra quanto tempo falta e o ritmo semanal necessário.
-- =============================================================================

alter table public.profiles
  add column weight_goal_date date;

comment on column public.profiles.weight_goal_date is
  'Prazo da meta de peso (null = sem prazo).';

grant update (weight_goal_date) on public.profiles to authenticated;
