-- =============================================================================
-- F05 — Histórico de treinos
--
-- Duas views com os totais calculados no banco. Assim o app não precisa
-- baixar todas as séries para montar o histórico, e o limite de 1.000 linhas
-- por consulta do Supabase não corta os números.
--
-- security_invoker: a view respeita o RLS de quem consulta (cada usuário só
-- vê os próprios registros).
-- =============================================================================

-- Uma linha por sessão, com a quantidade de exercícios, séries e o volume
create view public.session_summaries
with (security_invoker = true)
as
select
  ws.id,
  ws.user_id,
  ws.workout_id,
  ws.workout_name,
  ws.status,
  ws.started_at,
  ws.finished_at,
  count(distinct ss.exercise_id)::int                    as exercise_count,
  count(ss.id)::int                                      as set_count,
  coalesce(sum(ss.reps * ss.weight_kg), 0)::numeric(12, 2) as volume_kg
from public.workout_sessions ws
left join public.session_sets ss on ss.session_id = ws.id
group by ws.id;

comment on view public.session_summaries is
  'Resumo de cada sessão: exercícios, séries e volume (carga × repetições). F05.';

-- Uma linha por usuário e exercício, considerando só sessões finalizadas
create view public.exercise_history
with (security_invoker = true)
as
select
  ss.user_id,
  ss.exercise_id,
  e.name                              as exercise_name,
  mg.name                             as muscle_group,
  count(distinct ss.session_id)::int  as session_count,
  count(*)::int                       as set_count,
  max(ss.weight_kg)                   as best_weight_kg,
  max(ws.started_at)                  as last_performed_at
from public.session_sets ss
join public.workout_sessions ws on ws.id = ss.session_id
join public.exercises e on e.id = ss.exercise_id
left join public.muscle_groups mg on mg.id = e.muscle_group_id
where ws.status = 'finished'
group by ss.user_id, ss.exercise_id, e.name, mg.name;

comment on view public.exercise_history is
  'Exercícios já realizados pelo usuário em sessões finalizadas, com totais e recorde de carga. F05/F06.';

-- Só leitura para usuários logados
revoke all on public.session_summaries, public.exercise_history from anon, authenticated;
grant select on public.session_summaries, public.exercise_history to authenticated;
