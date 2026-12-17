-- =============================================================================
-- F06 — Acompanhamento da progressão de carga
--
-- Uma linha por usuário, exercício e sessão finalizada, com os números usados
-- para comparar sessões. Calculado no banco para não precisar baixar todas as
-- séries. security_invoker: respeita o RLS de quem consulta.
-- =============================================================================

create view public.exercise_session_stats
with (security_invoker = true)
as
select
  ss.user_id,
  ss.exercise_id,
  ss.session_id,
  ws.workout_name,
  ws.started_at,
  count(*)::int                                   as set_count,
  sum(ss.reps)::int                               as total_reps,
  max(ss.weight_kg)                               as top_weight_kg,
  sum(ss.reps * ss.weight_kg)::numeric(12, 2)     as volume_kg,
  -- 1RM estimado pela fórmula de Epley, só com séries de 1 a 12 repetições
  -- (acima disso a estimativa perde precisão)
  max(round(ss.weight_kg * (1 + ss.reps / 30.0), 1))
    filter (where ss.reps between 1 and 12 and ss.weight_kg > 0) as estimated_1rm_kg,
  -- 1 = sessão mais recente do exercício, 2 = a anterior...
  row_number() over (
    partition by ss.user_id, ss.exercise_id
    order by ws.started_at desc
  )::int                                          as recency
from public.session_sets ss
join public.workout_sessions ws on ws.id = ss.session_id
where ws.status = 'finished'
group by ss.user_id, ss.exercise_id, ss.session_id, ws.workout_name, ws.started_at;

comment on view public.exercise_session_stats is
  'Números de cada exercício em cada sessão finalizada: carga máxima, volume, repetições e 1RM estimado (F06).';

revoke all on public.exercise_session_stats from anon, authenticated;
grant select on public.exercise_session_stats to authenticated;
