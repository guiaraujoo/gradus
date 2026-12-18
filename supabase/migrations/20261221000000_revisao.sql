-- =============================================================================
-- Gradus — revisão geral: regras que antes só o app garantia
--
-- A API do Supabase é pública: com a chave publicável e o próprio login, dá
-- para gravar direto nas tabelas sem passar pelo app. O RLS já impede mexer
-- nos dados de outra pessoa; aqui o banco passa a exigir também os limites
-- que o app valida.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. No máximo uma sessão de treino em andamento por usuário
--    (dois toques rápidos em "Iniciar treino" podiam criar duas)
-- -----------------------------------------------------------------------------

-- Se já houver mais de uma, finaliza as mais antigas, mantendo as séries
with extras as (
  select id
  from (
    select id, row_number() over (partition by user_id order by started_at desc) as n
    from public.workout_sessions
    where status = 'in_progress'
  ) ranked
  where n > 1
)
update public.workout_sessions ws
set status = 'finished',
    finished_at = greatest(
      ws.started_at,
      coalesce((select max(ss.created_at) from public.session_sets ss where ss.session_id = ws.id), ws.started_at)
    )
where ws.id in (select id from extras);

create unique index workout_sessions_one_in_progress_key
  on public.workout_sessions (user_id)
  where status = 'in_progress';

-- -----------------------------------------------------------------------------
-- 2. Limites de tamanho dos textos (os mesmos do app)
--    "not valid": vale para gravações novas sem reprocessar as antigas
-- -----------------------------------------------------------------------------

alter table public.profiles
  add constraint profiles_name_length check (char_length(name) <= 60) not valid;

alter table public.workouts
  add constraint workouts_description_length check (char_length(description) <= 300) not valid;

alter table public.workout_exercises
  add constraint workout_exercises_target_reps_length check (char_length(target_reps) <= 20) not valid,
  add constraint workout_exercises_notes_length check (char_length(notes) <= 300) not valid;

alter table public.workout_sessions
  add constraint workout_sessions_workout_name_length check (char_length(workout_name) <= 80) not valid,
  add constraint workout_sessions_notes_length check (char_length(notes) <= 300) not valid;

alter table public.session_sets
  add constraint session_sets_notes_length check (char_length(notes) <= 200) not valid;

alter table public.cardio_sessions
  add constraint cardio_sessions_notes_length check (char_length(notes) <= 300) not valid,
  add constraint cardio_sessions_duration_max check (duration_minutes <= 1440) not valid;

alter table public.cardio_intervals
  add constraint cardio_intervals_duration_max check (duration_minutes <= 1440) not valid,
  add constraint cardio_intervals_speed_max check (speed_kmh <= 80) not valid,
  add constraint cardio_intervals_incline_range check (incline_percent between -10 and 40) not valid;

alter table public.body_weights
  add constraint body_weights_notes_length check (char_length(notes) <= 200) not valid;

alter table public.exercises
  add constraint exercises_name_length check (char_length(name) between 1 and 80) not valid,
  add constraint exercises_description_length check (char_length(description) <= 500) not valid;

alter table public.machines
  add constraint machines_name_length check (char_length(name) between 1 and 80) not valid,
  add constraint machines_description_length check (char_length(description) <= 300) not valid;

-- O nome vem do cadastro (metadados do Supabase Auth): corta em 60 caracteres
-- para o cadastro nunca falhar por causa do limite acima
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 60));
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Exercícios arquivados não entram em treinos novos
--    (continuam visíveis no histórico e nos treinos em que já estavam)
-- -----------------------------------------------------------------------------

drop policy "Usuário gerencia exercícios dos próprios treinos" on public.workout_exercises;

create policy "Usuário vê exercícios dos próprios treinos"
  on public.workout_exercises for select to authenticated
  using (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
  );

create policy "Usuário remove exercícios dos próprios treinos"
  on public.workout_exercises for delete to authenticated
  using (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
  );

create policy "Usuário adiciona exercícios aos próprios treinos"
  on public.workout_exercises for insert to authenticated
  with check (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id and e.owner_id is null and e.archived_at is null
    )
  );

create policy "Usuário edita exercícios dos próprios treinos"
  on public.workout_exercises for update to authenticated
  using (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and exists (select 1 from public.exercises e where e.id = exercise_id and e.owner_id is null)
  );
