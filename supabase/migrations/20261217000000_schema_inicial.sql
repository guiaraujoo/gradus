-- =============================================================================
-- Gradus — esquema inicial
-- Cobre: perfis (F01/F09), catálogo (F03/F14), treinos (F02), sessões e séries
-- (F04/F05/F06/F11), cardio (F12) e peso corporal (F13).
--
-- Convenções:
--   * Cargas e pesos são sempre gravados em kg; a unidade de exibição fica no perfil.
--   * Toda tabela tem RLS ligado: cada usuário só enxerga e altera os próprios dados.
--   * auth.uid() é chamado como (select auth.uid()) por desempenho (recomendação do Supabase).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfis
-- -----------------------------------------------------------------------------

create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  name             text not null default '',
  role             text not null default 'user' check (role in ('user', 'admin')),
  weight_unit      text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  -- Dia da semana de referência para a pesagem (0 = domingo ... 6 = sábado). Opcional.
  weigh_in_weekday smallint check (weigh_in_weekday between 0 and 6),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.profiles is 'Dados do usuário além dos de autenticação (F01, F09).';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Verdadeiro se o usuário logado for administrador.
-- security definer evita recursão de RLS ao consultar profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- Catálogo: grupos musculares, máquinas e exercícios
-- -----------------------------------------------------------------------------

create table public.muscle_groups (
  id   smallint generated always as identity primary key,
  name text not null unique
);

create table public.machines (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger machines_set_updated_at
  before update on public.machines
  for each row execute function public.set_updated_at();

create table public.exercises (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  description     text,
  -- livre, máquina, cabo, peso corporal...
  category        text not null default 'livre'
                  check (category in ('livre', 'maquina', 'cabo', 'peso_corporal', 'outro')),
  muscle_group_id smallint references public.muscle_groups (id) on delete set null,
  machine_id      uuid references public.machines (id) on delete set null,
  -- null = exercício do catálogo geral (administração); preenchido = exercício personalizado
  owner_id        uuid references public.profiles (id) on delete cascade,
  -- Exercícios com histórico não são apagados: são arquivados
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on column public.exercises.owner_id is 'null = catálogo geral; uuid = exercício personalizado do usuário (F03).';

create index exercises_owner_id_idx on public.exercises (owner_id);
create index exercises_muscle_group_id_idx on public.exercises (muscle_group_id);
create unique index exercises_catalog_name_key
  on public.exercises (lower(name)) where owner_id is null;
create unique index exercises_custom_name_key
  on public.exercises (owner_id, lower(name)) where owner_id is not null;

create trigger exercises_set_updated_at
  before update on public.exercises
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Treinos (fichas montadas pelo usuário)
-- -----------------------------------------------------------------------------

create table public.workouts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  description text,
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index workouts_user_id_idx on public.workouts (user_id, position);

create trigger workouts_set_updated_at
  before update on public.workouts
  for each row execute function public.set_updated_at();

create table public.workout_exercises (
  id          uuid primary key default gen_random_uuid(),
  workout_id  uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position    integer not null default 0,
  target_sets smallint check (target_sets between 1 and 20),
  -- Texto para aceitar faixas como "8-12" ou "até a falha"
  target_reps text,
  notes       text
);

create index workout_exercises_workout_id_idx on public.workout_exercises (workout_id, position);
create index workout_exercises_exercise_id_idx on public.workout_exercises (exercise_id);

-- -----------------------------------------------------------------------------
-- Sessões de treino e séries registradas
-- -----------------------------------------------------------------------------

create table public.workout_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Se o treino for excluído, o histórico continua (F05)
  workout_id   uuid references public.workouts (id) on delete set null,
  -- Cópia do nome do treino no momento da sessão, para o histórico
  workout_name text not null,
  status       text not null default 'in_progress' check (status in ('in_progress', 'finished')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  notes        text,
  check (finished_at is null or finished_at >= started_at)
);

create index workout_sessions_user_started_idx on public.workout_sessions (user_id, started_at desc);
create index workout_sessions_workout_id_idx on public.workout_sessions (workout_id);

create table public.session_sets (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.workout_sessions (id) on delete cascade,
  -- Repetido aqui para simplificar RLS e consultas de progressão (F06, F11)
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  set_number  smallint not null check (set_number >= 1),
  reps        smallint not null check (reps between 0 and 1000),
  weight_kg   numeric(6, 2) not null default 0 check (weight_kg >= 0),
  notes       text,
  created_at  timestamptz not null default now(),
  unique (session_id, exercise_id, set_number)
);

create index session_sets_session_id_idx on public.session_sets (session_id);
create index session_sets_user_exercise_idx on public.session_sets (user_id, exercise_id, created_at desc);
create index session_sets_exercise_id_idx on public.session_sets (exercise_id);

-- Garante que a série pertence a uma sessão do mesmo usuário
create or replace function public.check_session_set_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.workout_sessions s
    where s.id = new.session_id and s.user_id = new.user_id
  ) then
    raise exception 'A sessão não pertence a este usuário';
  end if;
  return new;
end;
$$;

create trigger session_sets_check_owner
  before insert or update on public.session_sets
  for each row execute function public.check_session_set_owner();

-- -----------------------------------------------------------------------------
-- Cardio (F12)
-- -----------------------------------------------------------------------------

create table public.cardio_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  modality         text not null
                   check (modality in ('esteira', 'bicicleta', 'eliptico', 'escada', 'remo', 'corrida', 'caminhada', 'outro')),
  performed_at     timestamptz not null default now(),
  duration_minutes numeric(6, 2) not null check (duration_minutes > 0),
  distance_km      numeric(6, 2) check (distance_km >= 0),
  notes            text,
  created_at       timestamptz not null default now()
);

create index cardio_sessions_user_performed_idx on public.cardio_sessions (user_id, performed_at desc);

-- Mudanças de velocidade/intensidade ao longo da atividade
create table public.cardio_intervals (
  id                uuid primary key default gen_random_uuid(),
  cardio_session_id uuid not null references public.cardio_sessions (id) on delete cascade,
  position          smallint not null default 0,
  duration_minutes  numeric(6, 2) check (duration_minutes > 0),
  speed_kmh         numeric(5, 2) check (speed_kmh >= 0),
  incline_percent   numeric(4, 1),
  -- Nível do aparelho (bicicleta, elíptico...) ou percepção de esforço
  intensity         smallint check (intensity between 0 and 30)
);

create index cardio_intervals_session_idx on public.cardio_intervals (cardio_session_id, position);

-- -----------------------------------------------------------------------------
-- Peso corporal (F13)
-- -----------------------------------------------------------------------------

create table public.body_weights (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg   numeric(5, 2) not null check (weight_kg between 20 and 400),
  notes       text,
  created_at  timestamptz not null default now(),
  -- Uma pesagem por dia; registrar de novo no mesmo dia atualiza o valor
  unique (user_id, measured_on)
);

-- =============================================================================
-- Row Level Security
-- =============================================================================

alter table public.profiles          enable row level security;
alter table public.muscle_groups     enable row level security;
alter table public.machines          enable row level security;
alter table public.exercises         enable row level security;
alter table public.workouts          enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions  enable row level security;
alter table public.session_sets      enable row level security;
alter table public.cardio_sessions   enable row level security;
alter table public.cardio_intervals  enable row level security;
alter table public.body_weights      enable row level security;

-- Perfis --------------------------------------------------------------------

create policy "Usuário vê o próprio perfil; admin vê todos"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Usuário edita o próprio perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- O usuário NÃO pode alterar o próprio papel (role): só estas colunas são editáveis
revoke update on public.profiles from authenticated, anon;
grant update (name, weight_unit, weigh_in_weekday) on public.profiles to authenticated;

-- Catálogo (grupos musculares e máquinas) ------------------------------------

create policy "Usuários logados veem os grupos musculares"
  on public.muscle_groups for select to authenticated using (true);

create policy "Admin gerencia grupos musculares"
  on public.muscle_groups for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Usuários logados veem as máquinas"
  on public.machines for select to authenticated using (true);

create policy "Admin gerencia máquinas"
  on public.machines for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Exercícios ------------------------------------------------------------------

create policy "Ver exercícios: catálogo geral e próprios"
  on public.exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create policy "Criar exercício: próprio ou catálogo (admin)"
  on public.exercises for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  );

create policy "Editar exercício: próprio ou catálogo (admin)"
  on public.exercises for update to authenticated
  using (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  )
  with check (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  );

create policy "Excluir exercício: próprio ou catálogo (admin)"
  on public.exercises for delete to authenticated
  using (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  );

-- Treinos ---------------------------------------------------------------------

create policy "Usuário gerencia os próprios treinos"
  on public.workouts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Usuário gerencia exercícios dos próprios treinos"
  on public.workout_exercises for all to authenticated
  using (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id
        and (e.owner_id is null or e.owner_id = (select auth.uid()))
    )
  );

-- Sessões e séries ------------------------------------------------------------

create policy "Usuário gerencia as próprias sessões"
  on public.workout_sessions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Usuário gerencia as próprias séries"
  on public.session_sets for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id
        and (e.owner_id is null or e.owner_id = (select auth.uid()))
    )
  );

-- Cardio ----------------------------------------------------------------------

create policy "Usuário gerencia os próprios cardios"
  on public.cardio_sessions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Usuário gerencia os intervalos dos próprios cardios"
  on public.cardio_intervals for all to authenticated
  using (
    exists (
      select 1 from public.cardio_sessions c
      where c.id = cardio_session_id and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.cardio_sessions c
      where c.id = cardio_session_id and c.user_id = (select auth.uid())
    )
  );

-- Peso corporal ---------------------------------------------------------------

create policy "Usuário gerencia as próprias pesagens"
  on public.body_weights for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- =============================================================================
-- Consulta de apoio: última execução de cada exercício (F11)
-- security_invoker = a view respeita o RLS de quem consulta
-- =============================================================================

create view public.last_exercise_performance
with (security_invoker = true)
as
select distinct on (ss.user_id, ss.exercise_id)
  ss.user_id,
  ss.exercise_id,
  ss.session_id,
  ws.started_at as performed_at
from public.session_sets ss
join public.workout_sessions ws on ws.id = ss.session_id
where ws.status = 'finished'
order by ss.user_id, ss.exercise_id, ws.started_at desc;

comment on view public.last_exercise_performance is
  'Sessão mais recente (finalizada) em que o usuário fez cada exercício. Junte com session_sets pelo session_id para ver as séries (F11).';
