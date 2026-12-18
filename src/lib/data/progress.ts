import "server-only";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Números de um exercício numa sessão finalizada. */
export type SessionStat = {
  sessionId: string;
  workoutName: string;
  startedAt: string;
  setCount: number;
  totalReps: number;
  topWeightKg: number;
  volumeKg: number;
  /** 1RM estimado (Epley); null sem séries de 1 a 12 repetições com carga. */
  estimated1rmKg: number | null;
};

export type Trend = "up" | "down" | "same";

/**
 * Compara duas sessões pela carga máxima. Com a mesma carga, o 1RM estimado
 * desempata: mais repetições com o mesmo peso também é evolução.
 */
export function trendBetween(previous: SessionStat, latest: SessionStat): Trend {
  const delta = latest.topWeightKg - previous.topWeightKg;
  if (delta !== 0) return delta > 0 ? "up" : "down";
  const oneRmDelta = (latest.estimated1rmKg ?? 0) - (previous.estimated1rmKg ?? 0);
  if (oneRmDelta === 0) return "same";
  return oneRmDelta > 0 ? "up" : "down";
}

type StatRow = {
  session_id: string;
  workout_name: string;
  started_at: string;
  set_count: number;
  total_reps: number;
  top_weight_kg: number;
  volume_kg: number;
  estimated_1rm_kg: number | null;
};

const STAT_COLUMNS =
  "session_id, workout_name, started_at, set_count, total_reps, top_weight_kg, volume_kg, estimated_1rm_kg";

function toStat(row: StatRow): SessionStat {
  return {
    sessionId: row.session_id,
    workoutName: row.workout_name,
    startedAt: row.started_at,
    setCount: row.set_count,
    totalReps: row.total_reps,
    topWeightKg: Number(row.top_weight_kg),
    volumeKg: Number(row.volume_kg),
    estimated1rmKg: row.estimated_1rm_kg === null ? null : Number(row.estimated_1rm_kg),
  };
}

// ---------------------------------------------------------------------------
// Visão geral (/evolucao)
// ---------------------------------------------------------------------------

export type ExerciseProgress = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  sessionCount: number;
  lastPerformedAt: string;
  latest: SessionStat;
  previous: SessionStat | null;
  trend: Trend | null;
};

/** Um treino com os exercícios dele que já têm registros, na ordem do treino. */
export type ProgressGroup = {
  /** null = exercícios que não estão em nenhum treino atual. */
  workoutId: string | null;
  name: string;
  exercises: ExerciseProgress[];
};

export type ProgressOverview = {
  /** Todos os exercícios com registros, do mais recente ao mais antigo. */
  exercises: ExerciseProgress[];
  groups: ProgressGroup[];
};

export async function getProgressOverview(): Promise<ProgressOverview> {
  const user = await getSessionUser();
  const supabase = await createClient();

  const [exercises, stats, workouts] = await Promise.all([
    supabase
      .from("exercise_history")
      .select("exercise_id, exercise_name, muscle_group, session_count, last_performed_at")
      .eq("user_id", user.id)
      .order("last_performed_at", { ascending: false }),
    // Só as duas sessões mais recentes de cada exercício
    supabase
      .from("exercise_session_stats")
      .select(`exercise_id, recency, ${STAT_COLUMNS}`)
      .eq("user_id", user.id)
      .lte("recency", 2),
    supabase
      .from("workouts")
      .select("id, name, workout_exercises(exercise_id, position)")
      .eq("user_id", user.id)
      .order("position")
      .order("created_at"),
  ]);
  if (workouts.error) throw new Error(`Erro ao carregar evolução: ${workouts.error.message}`);
  if (exercises.error) throw new Error(`Erro ao carregar evolução: ${exercises.error.message}`);
  if (stats.error) throw new Error(`Erro ao carregar evolução: ${stats.error.message}`);

  const byExercise = new Map<string, { latest?: SessionStat; previous?: SessionStat }>();
  for (const row of stats.data) {
    const entry = byExercise.get(row.exercise_id) ?? {};
    entry[row.recency === 1 ? "latest" : "previous"] = toStat(row);
    byExercise.set(row.exercise_id, entry);
  }

  const list: ExerciseProgress[] = exercises.data.flatMap((exercise) => {
    const entry = byExercise.get(exercise.exercise_id);
    if (!entry?.latest) return [];
    return [
      {
        exerciseId: exercise.exercise_id,
        name: exercise.exercise_name,
        muscleGroup: exercise.muscle_group,
        sessionCount: exercise.session_count,
        lastPerformedAt: exercise.last_performed_at,
        latest: entry.latest,
        previous: entry.previous ?? null,
        trend: entry.previous ? trendBetween(entry.previous, entry.latest) : null,
      },
    ];
  });

  // Agrupa por treino. Um exercício em dois treinos aparece nos dois; os que
  // saíram de todos os treinos ficam em "Outros exercícios".
  const byId = new Map(list.map((exercise) => [exercise.exerciseId, exercise]));
  const grouped = new Set<string>();
  const groups: ProgressGroup[] = [];
  for (const workout of workouts.data) {
    const items = [...(workout.workout_exercises ?? [])].sort((a, b) => a.position - b.position);
    const inWorkout = items.flatMap((item) => {
      const exercise = byId.get(item.exercise_id);
      return exercise ? [exercise] : [];
    });
    if (inWorkout.length === 0) continue;
    for (const exercise of inWorkout) grouped.add(exercise.exerciseId);
    groups.push({ workoutId: workout.id, name: workout.name, exercises: inWorkout });
  }
  const others = list.filter((exercise) => !grouped.has(exercise.exerciseId));
  if (others.length > 0) groups.push({ workoutId: null, name: "Outros exercícios", exercises: others });

  return { exercises: list, groups };
}

// ---------------------------------------------------------------------------
// Um exercício (/evolucao/[id])
// ---------------------------------------------------------------------------

export const PERIODS = [
  { value: "30d", label: "30 dias", days: 30 },
  { value: "90d", label: "90 dias", days: 90 },
  { value: "1a", label: "1 ano", days: 365 },
  { value: "tudo", label: "Tudo", days: null },
] as const;

export type Period = (typeof PERIODS)[number]["value"];
export const DEFAULT_PERIOD: Period = "90d";

export function parsePeriod(value: string | string[] | undefined): Period {
  return PERIODS.some((period) => period.value === value) ? (value as Period) : DEFAULT_PERIOD;
}

export type ComparedSet = { reps: number; weightKg: number };

export type ExerciseProgressDetail = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  /** Recorde e total de sessões, considerando todo o histórico. */
  allTimeBestKg: number | null;
  allTimeSessions: number;
  /** Sessões do período, da mais recente para a mais antiga. */
  sessions: SessionStat[];
  comparison: {
    older: SessionStat;
    newer: SessionStat;
    olderSets: ComparedSet[];
    newerSets: ComparedSet[];
  } | null;
};

const MAX_SESSIONS = 200;

export async function getExerciseProgress(
  exerciseId: string,
  period: Period,
  compare: { a?: string; b?: string },
): Promise<ExerciseProgressDetail | null> {
  if (!z.uuid().safeParse(exerciseId).success) return null;
  const user = await getSessionUser();
  const supabase = await createClient();

  const days = PERIODS.find((item) => item.value === period)?.days ?? null;
  let statsQuery = supabase
    .from("exercise_session_stats")
    .select(STAT_COLUMNS)
    .eq("user_id", user.id)
    .eq("exercise_id", exerciseId)
    .order("started_at", { ascending: false })
    .limit(MAX_SESSIONS);
  if (days !== null) {
    statsQuery = statsQuery.gte("started_at", new Date(Date.now() - days * 86_400_000).toISOString());
  }

  const [exercise, history, stats] = await Promise.all([
    supabase.from("exercises").select("id, name, muscle_group:muscle_groups(name)").eq("id", exerciseId).maybeSingle(),
    supabase
      .from("exercise_history")
      .select("best_weight_kg, session_count")
      .eq("user_id", user.id)
      .eq("exercise_id", exerciseId)
      .maybeSingle(),
    statsQuery,
  ]);
  for (const result of [exercise, history, stats]) {
    if (result.error) throw new Error(`Erro ao carregar evolução: ${result.error.message}`);
  }
  if (!exercise.data) return null;

  const sessions = (stats.data ?? []).map(toStat);

  // Sessões comparadas: as escolhidas, ou as duas mais recentes do período
  const pick = (id?: string) => sessions.find((session) => session.sessionId === id);
  let newer = pick(compare.b) ?? sessions[0];
  let older = pick(compare.a) ?? sessions.find((session) => session.startedAt < (newer?.startedAt ?? ""));
  if (older && newer && older.startedAt > newer.startedAt) [older, newer] = [newer, older];

  let comparison: ExerciseProgressDetail["comparison"] = null;
  if (older && newer && older.sessionId !== newer.sessionId) {
    const { data, error } = await supabase
      .from("session_sets")
      .select("session_id, set_number, reps, weight_kg")
      .eq("user_id", user.id)
      .eq("exercise_id", exerciseId)
      .in("session_id", [older.sessionId, newer.sessionId])
      .order("set_number");
    if (error) throw new Error(`Erro ao comparar sessões: ${error.message}`);
    const setsOf = (sessionId: string) =>
      data
        .filter((set) => set.session_id === sessionId)
        .map((set) => ({ reps: set.reps, weightKg: Number(set.weight_kg) }));
    comparison = { older, newer, olderSets: setsOf(older.sessionId), newerSets: setsOf(newer.sessionId) };
  }

  return {
    exerciseId: exercise.data.id,
    name: exercise.data.name,
    muscleGroup: exercise.data.muscle_group?.name ?? null,
    allTimeBestKg: history.data ? Number(history.data.best_weight_kg) : null,
    allTimeSessions: history.data?.session_count ?? 0,
    sessions,
    comparison,
  };
}
