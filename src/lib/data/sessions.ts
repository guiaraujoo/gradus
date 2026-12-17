import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SessionDetail = {
  id: string;
  workoutId: string | null;
  workoutName: string;
  status: "in_progress" | "finished";
  startedAt: string;
  finishedAt: string | null;
  plannedExercises: {
    id: string;
    name: string;
    muscleGroup: string | null;
    targetSets: number | null;
    targetReps: string | null;
  }[];
};

export async function getSession(id: string): Promise<SessionDetail | null> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workout_sessions")
    .select(
      `id, workout_id, workout_name, status, started_at, finished_at,
       workout:workouts(workout_exercises(id, position, target_sets, target_reps,
         exercise:exercises(name, muscle_group:muscle_groups(name))))`,
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error && error.code !== "22P02") throw new Error(`Erro ao carregar sessão: ${error.message}`);
  if (!data) return null;

  const planned = [...(data.workout?.workout_exercises ?? [])].sort((a, b) => a.position - b.position);

  return {
    id: data.id,
    workoutId: data.workout_id,
    workoutName: data.workout_name,
    status: data.status === "finished" ? "finished" : "in_progress",
    startedAt: data.started_at,
    finishedAt: data.finished_at,
    plannedExercises: planned.map((item) => ({
      id: item.id,
      name: item.exercise?.name ?? "",
      muscleGroup: item.exercise?.muscle_group?.name ?? null,
      targetSets: item.target_sets,
      targetReps: item.target_reps,
    })),
  };
}
