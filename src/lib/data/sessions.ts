import "server-only";
import { getSessionUser } from "@/lib/auth";
import { relativeDay } from "@/lib/dates";
import { suggestLoad, type LoadSuggestion } from "@/lib/load-suggestion";
import { createClient } from "@/lib/supabase/server";

export type LoggedSet = {
  id: string;
  exerciseId: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  notes: string | null;
  /** Repetições que ainda sairiam: 0 a 2, ou 3 = três ou mais (null = não informado). */
  repsInReserve: number | null;
};

/** Última vez que o exercício foi feito antes desta sessão (F11). */
export type PreviousPerformance = {
  sessionId: string;
  workoutName: string;
  startedAt: string;
  /** "ontem", "há 3 dias", "12 de dez." */
  whenLabel: string;
  sets: { reps: number; weightKg: number; notes: string | null; repsInReserve: number | null }[];
};

export type SessionExercise = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  /** Foto do exercício ou, na falta dela, da máquina (null = sem foto). */
  imagePath: string | null;
  /** false quando o exercício não está (mais) no treino desta sessão. */
  inWorkout: boolean;
  targetSets: number | null;
  targetReps: string | null;
  sets: LoggedSet[];
  /** null quando não há registros anteriores. */
  previous: PreviousPerformance | null;
  /** Subir ou manter a carga, pela última vez e pela meta (null = sem base para sugerir). */
  suggestion: LoadSuggestion | null;
};

export type SessionDetail = {
  id: string;
  workoutId: string | null;
  workoutName: string;
  status: "in_progress" | "finished";
  startedAt: string;
  finishedAt: string | null;
  notes: string | null;
  exercises: SessionExercise[];
  /** Exercícios do treino tirados só desta sessão (voltam na próxima). */
  skipped: { exerciseId: string; name: string }[];
};

type ExerciseInfo = {
  name: string;
  image_path: string | null;
  machine: { image_path: string | null } | null;
  muscle_group: { name: string } | null;
} | null;

export async function getSession(id: string): Promise<SessionDetail | null> {
  const user = await getSessionUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workout_sessions")
    .select(
      `id, workout_id, workout_name, status, started_at, finished_at, notes, skipped_exercise_ids,
       workout:workouts(workout_exercises(exercise_id, position, target_sets, target_reps,
         exercise:exercises(name, image_path, machine:machines(image_path), muscle_group:muscle_groups(name)))),
       session_sets(id, exercise_id, set_number, reps, weight_kg, notes, reps_in_reserve,
         exercise:exercises(name, image_path, machine:machines(image_path), muscle_group:muscle_groups(name)))`,
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error && error.code !== "22P02") throw new Error(`Erro ao carregar sessão: ${error.message}`);
  if (!data) return null;

  // Exercícios do treino, na ordem planejada
  const exercises = new Map<string, SessionExercise>();
  const planned = [...(data.workout?.workout_exercises ?? [])].sort((a, b) => a.position - b.position);
  const skippedIds = new Set(data.skipped_exercise_ids ?? []);
  const skipped: SessionDetail["skipped"] = [];
  for (const item of planned) {
    if (skippedIds.has(item.exercise_id)) {
      skipped.push({ exerciseId: item.exercise_id, name: item.exercise?.name ?? "Exercício" });
      continue;
    }
    exercises.set(item.exercise_id, {
      ...describe(item.exercise_id, item.exercise),
      inWorkout: true,
      targetSets: item.target_sets,
      targetReps: item.target_reps,
    });
  }

  // Séries registradas. Um exercício pode ter saído do treino depois da
  // sessão (ou o treino ter sido excluído): ele continua aparecendo aqui.
  const sets = [...data.session_sets].sort((a, b) => a.set_number - b.set_number);
  for (const set of sets) {
    let exercise = exercises.get(set.exercise_id);
    if (!exercise) {
      exercise = {
        ...describe(set.exercise_id, set.exercise),
        inWorkout: false,
        targetSets: null,
        targetReps: null,
      };
      exercises.set(set.exercise_id, exercise);
    }
    exercise.sets.push({
      id: set.id,
      exerciseId: set.exercise_id,
      setNumber: set.set_number,
      reps: set.reps,
      weightKg: Number(set.weight_kg),
      notes: set.notes,
      repsInReserve: set.reps_in_reserve,
    });
  }

  const list = [...exercises.values()];
  const previous = await getPreviousPerformances(
    supabase,
    user.id,
    data.started_at,
    list.map((exercise) => exercise.exerciseId),
  );
  for (const exercise of list) {
    exercise.previous = previous.get(exercise.exerciseId) ?? null;
    exercise.suggestion =
      exercise.previous && exercise.inWorkout
        ? suggestLoad({
            previousSets: exercise.previous.sets,
            targetSets: exercise.targetSets,
            targetReps: exercise.targetReps,
          })
        : null;
  }

  return {
    id: data.id,
    workoutId: data.workout_id,
    workoutName: data.workout_name,
    status: data.status === "finished" ? "finished" : "in_progress",
    startedAt: data.started_at,
    finishedAt: data.finished_at,
    notes: data.notes,
    exercises: list,
    skipped,
  };
}

function describe(exerciseId: string, exercise: ExerciseInfo) {
  return {
    exerciseId,
    name: exercise?.name ?? "Exercício",
    muscleGroup: exercise?.muscle_group?.name ?? null,
    imagePath: exercise?.image_path ?? exercise?.machine?.image_path ?? null,
    sets: [] as LoggedSet[],
    previous: null,
    suggestion: null,
  };
}

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Para cada exercício, a sessão finalizada mais recente antes de `before` em
 * que ele foi feito, em qualquer treino (F11). Uma consulta por exercício, em
 * paralelo: cada uma traz só uma sessão.
 */
async function getPreviousPerformances(supabase: Client, userId: string, before: string, exerciseIds: string[]) {
  const now = new Date();
  const results = await Promise.all(
    exerciseIds.map((exerciseId) =>
      supabase
        .from("workout_sessions")
        .select("id, workout_name, started_at, session_sets!inner(set_number, reps, weight_kg, notes, reps_in_reserve)")
        .eq("user_id", userId)
        .eq("status", "finished")
        .lt("started_at", before)
        .eq("session_sets.exercise_id", exerciseId)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ),
  );

  const previous = new Map<string, PreviousPerformance>();
  results.forEach(({ data, error }, index) => {
    if (error) throw new Error(`Erro ao carregar treino anterior: ${error.message}`);
    if (!data) return;
    previous.set(exerciseIds[index], {
      sessionId: data.id,
      workoutName: data.workout_name,
      startedAt: data.started_at,
      whenLabel: relativeDay(data.started_at, now),
      sets: [...data.session_sets]
        .sort((a, b) => a.set_number - b.set_number)
        .map((set) => ({
          reps: set.reps,
          weightKg: Number(set.weight_kg),
          notes: set.notes,
          repsInReserve: set.reps_in_reserve,
        })),
    });
  });
  return previous;
}

// ---------------------------------------------------------------------------
// Conquistas da sessão (tela de conclusão)
// ---------------------------------------------------------------------------

export type SessionRecord = { exerciseId: string; name: string; weightKg: number; previousBestKg: number };

export type SessionAchievements = {
  /** Recordes de carga batidos nesta sessão (maior carga já registrada no exercício). */
  records: SessionRecord[];
  /** Exercícios feitos pela primeira vez nesta sessão. */
  firstTimes: number;
  /** A última vez que este mesmo treino foi feito, para comparar. */
  previousWorkout: { startedAt: string; volumeKg: number; setCount: number; durationSeconds: number | null } | null;
};

/**
 * Recordes e comparação com a vez anterior do mesmo treino. Usa a visão
 * exercise_session_stats (uma linha por exercício e sessão finalizada).
 */
export async function getSessionAchievements(session: SessionDetail): Promise<SessionAchievements> {
  const user = await getSessionUser();
  const supabase = await createClient();
  const exerciseIds = session.exercises.filter((exercise) => exercise.sets.length > 0).map((e) => e.exerciseId);

  const [stats, previous] = await Promise.all([
    exerciseIds.length === 0
      ? Promise.resolve({ data: [] as { exercise_id: string; top_weight_kg: number }[], error: null })
      : supabase
          .from("exercise_session_stats")
          .select("exercise_id, top_weight_kg")
          .eq("user_id", user.id)
          .in("exercise_id", exerciseIds)
          .lt("started_at", session.startedAt),
    session.workoutId
      ? supabase
          .from("workout_sessions")
          .select("started_at, finished_at, session_sets(reps, weight_kg)")
          .eq("user_id", user.id)
          .eq("workout_id", session.workoutId)
          .eq("status", "finished")
          .lt("started_at", session.startedAt)
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (stats.error) throw new Error(`Erro ao carregar conquistas: ${stats.error.message}`);
  if (previous.error) throw new Error(`Erro ao carregar conquistas: ${previous.error.message}`);

  const bestBefore = new Map<string, number>();
  for (const row of stats.data) {
    bestBefore.set(row.exercise_id, Math.max(bestBefore.get(row.exercise_id) ?? 0, Number(row.top_weight_kg)));
  }

  const records: SessionRecord[] = [];
  let firstTimes = 0;
  for (const exercise of session.exercises) {
    if (exercise.sets.length === 0) continue;
    const top = Math.max(...exercise.sets.map((set) => set.weightKg));
    const before = bestBefore.get(exercise.exerciseId);
    if (before === undefined) firstTimes += 1;
    else if (top > before && top > 0) {
      records.push({ exerciseId: exercise.exerciseId, name: exercise.name, weightKg: top, previousBestKg: before });
    }
  }

  const last = previous.data;
  return {
    records,
    firstTimes,
    previousWorkout: last
      ? {
          startedAt: last.started_at,
          volumeKg: last.session_sets.reduce((total, set) => total + set.reps * Number(set.weight_kg), 0),
          setCount: last.session_sets.length,
          durationSeconds: last.finished_at
            ? Math.round((Date.parse(last.finished_at) - Date.parse(last.started_at)) / 1000)
            : null,
        }
      : null,
  };
}
