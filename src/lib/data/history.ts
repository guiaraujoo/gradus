import "server-only";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Sessões por página no histórico. */
export const HISTORY_PAGE_SIZE = 20;

export type SessionSummary = {
  id: string;
  workoutName: string;
  status: "in_progress" | "finished";
  startedAt: string;
  finishedAt: string | null;
  exerciseCount: number;
  setCount: number;
  volumeKg: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

/**
 * Converte o parâmetro ?antes= da URL num instante válido, ou null.
 * Paginação por data: "sessões que começaram antes de X".
 */
export function parseCursor(value: string | string[] | undefined) {
  if (typeof value !== "string") return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function nextCursorOf<T>(rows: T[], startedAt: (row: T) => string) {
  if (rows.length <= HISTORY_PAGE_SIZE) return null;
  return startedAt(rows[HISTORY_PAGE_SIZE - 1]);
}

/** Sessões em ordem cronológica (mais recentes primeiro). */
export async function getSessionHistory(before: string | null): Promise<Page<SessionSummary>> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  let query = supabase
    .from("session_summaries")
    .select("id, workout_name, status, started_at, finished_at, exercise_count, set_count, volume_kg")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(HISTORY_PAGE_SIZE + 1);
  if (before) query = query.lt("started_at", before);

  const { data, error } = await query;
  if (error) throw new Error(`Erro ao carregar histórico: ${error.message}`);

  return {
    items: data.slice(0, HISTORY_PAGE_SIZE).map((row) => ({
      id: row.id,
      workoutName: row.workout_name,
      status: row.status === "finished" ? "finished" : "in_progress",
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      exerciseCount: row.exercise_count,
      setCount: row.set_count,
      volumeKg: Number(row.volume_kg),
    })),
    nextCursor: nextCursorOf(data, (row) => row.started_at),
  };
}

export type ExerciseSummary = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  sessionCount: number;
  setCount: number;
  bestWeightKg: number;
  lastPerformedAt: string;
};

function toExerciseSummary(row: {
  exercise_id: string;
  exercise_name: string;
  muscle_group: string | null;
  session_count: number;
  set_count: number;
  best_weight_kg: number;
  last_performed_at: string;
}): ExerciseSummary {
  return {
    exerciseId: row.exercise_id,
    name: row.exercise_name,
    muscleGroup: row.muscle_group,
    sessionCount: row.session_count,
    setCount: row.set_count,
    bestWeightKg: Number(row.best_weight_kg),
    lastPerformedAt: row.last_performed_at,
  };
}

const EXERCISE_SUMMARY_COLUMNS =
  "exercise_id, exercise_name, muscle_group, session_count, set_count, best_weight_kg, last_performed_at";

/** Exercícios já feitos em treinos finalizados, do mais recente ao mais antigo. */
export async function getExercisesHistory(): Promise<ExerciseSummary[]> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("exercise_history")
    .select(EXERCISE_SUMMARY_COLUMNS)
    .eq("user_id", user.id)
    .order("last_performed_at", { ascending: false });
  if (error) throw new Error(`Erro ao carregar exercícios: ${error.message}`);

  return data.map(toExerciseSummary);
}

export type ExerciseSession = {
  sessionId: string;
  workoutName: string;
  startedAt: string;
  sets: { setNumber: number; reps: number; weightKg: number; notes: string | null }[];
};

export type ExerciseHistory = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  summary: ExerciseSummary | null;
  sessions: Page<ExerciseSession>;
};

/** Todas as vezes que o usuário fez um exercício, com as séries de cada sessão. */
export async function getExerciseHistory(exerciseId: string, before: string | null): Promise<ExerciseHistory | null> {
  if (!z.uuid().safeParse(exerciseId).success) return null;
  const user = await getCurrentUser();
  const supabase = await createClient();

  let sessionsQuery = supabase
    .from("workout_sessions")
    .select("id, workout_name, started_at, session_sets!inner(set_number, reps, weight_kg, notes)")
    .eq("user_id", user.id)
    .eq("status", "finished")
    .eq("session_sets.exercise_id", exerciseId)
    .order("started_at", { ascending: false })
    .limit(HISTORY_PAGE_SIZE + 1);
  if (before) sessionsQuery = sessionsQuery.lt("started_at", before);

  const [exercise, summary, sessions] = await Promise.all([
    supabase
      .from("exercises")
      .select("id, name, muscle_group:muscle_groups(name)")
      .eq("id", exerciseId)
      .maybeSingle(),
    supabase
      .from("exercise_history")
      .select(EXERCISE_SUMMARY_COLUMNS)
      .eq("user_id", user.id)
      .eq("exercise_id", exerciseId)
      .maybeSingle(),
    sessionsQuery,
  ]);

  for (const result of [exercise, summary, sessions]) {
    if (result.error) throw new Error(`Erro ao carregar exercício: ${result.error.message}`);
  }
  if (!exercise.data) return null;

  const rows = sessions.data ?? [];
  return {
    exerciseId: exercise.data.id,
    name: exercise.data.name,
    muscleGroup: exercise.data.muscle_group?.name ?? null,
    summary: summary.data ? toExerciseSummary(summary.data) : null,
    sessions: {
      items: rows.slice(0, HISTORY_PAGE_SIZE).map((row) => ({
        sessionId: row.id,
        workoutName: row.workout_name,
        startedAt: row.started_at,
        sets: [...row.session_sets]
          .sort((a, b) => a.set_number - b.set_number)
          .map((set) => ({
            setNumber: set.set_number,
            reps: set.reps,
            weightKg: Number(set.weight_kg),
            notes: set.notes,
          })),
      })),
      nextCursor: nextCursorOf(rows, (row) => row.started_at),
    },
  };
}
