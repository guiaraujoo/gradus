-- =============================================================================
-- Gradus — tirar exercício só do treino de hoje e vários dias de pesagem
--
-- 1. Treino em andamento: o usuário pode tirar um exercício só daquela
--    sessão. O treino (a ficha) não muda; o exercício volta na próxima vez.
-- 2. Pesagem: em vez de um dia de referência, uma lista de dias da semana.
--    A coluna antiga (weigh_in_weekday) fica até o código novo estar no ar;
--    o valor dela é copiado para a nova.
-- =============================================================================

alter table public.workout_sessions
  add column skipped_exercise_ids uuid[] not null default '{}';

comment on column public.workout_sessions.skipped_exercise_ids is
  'Exercícios do treino que o usuário tirou só desta sessão (a ficha do treino não muda).';

alter table public.profiles
  add column weigh_in_weekdays smallint[] not null default '{}'
  check (weigh_in_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]);

comment on column public.profiles.weigh_in_weekdays is
  'Dias da semana de referência para a pesagem (0 = domingo ... 6 = sábado). Vazio = sem dia fixo.';

update public.profiles
set weigh_in_weekdays = array[weigh_in_weekday]
where weigh_in_weekday is not null;

-- O usuário só pode alterar colunas liberadas uma a uma (ver schema inicial).
grant update (weigh_in_weekdays) on public.profiles to authenticated;
