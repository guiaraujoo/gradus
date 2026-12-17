import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LoggedSet = {
  id: string;
  exerciseId: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  notes: string | null;
};

export type SessionExercise = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  /** false quando o exercício não está (mais) no treino desta sessão. */
  inWorkout: boolean;
  targetSets: number | null;
  targetReps: string | null;
  sets: LoggedSet[];
};

export type SessionDetail = {
  id: string;
  workoutId: string | null;
  workoutName: string;
  status: "in_progress" | "finished";
  startedAt: string;
  finishedAt: string | null;
  exercises: SessionExercise[];
};

type ExerciseInfo = { name: string; muscle_group: { name: string } | null } | null;

export async function getSession(id: string): Promise<SessionDetail | null> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workout_sessions")
    .select(
      `id, workout_id, workout_name, status, started_at, finished_at,
       workout:workouts(workout_exercises(exercise_id, position, target_sets, target_reps,
         exercise:exercises(name, muscle_group:muscle_groups(name)))),
       session_sets(id, exercise_id, set_number, reps, weight_kg, notes,
         exercise:exercises(name, muscle_group:muscle_groups(name)))`,
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error && error.code !== "22P02") throw new Error(`Erro ao carregar sessão: ${error.message}`);
  if (!data) return null;

  // Exercícios do treino, na ordem planejada
  const exercises = new Map<string, SessionExercise>();
  const planned = [...(data.workout?.workout_exercises ?? [])].sort((a, b) => a.position - b.position);
  for (const item of planned) {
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
    });
  }

  return {
    id: data.id,
    workoutId: data.workout_id,
    workoutName: data.workout_name,
    status: data.status === "finished" ? "finished" : "in_progress",
    startedAt: data.started_at,
    finishedAt: data.finished_at,
    exercises: [...exercises.values()],
  };
}

function describe(exerciseId: string, exercise: ExerciseInfo) {
  return {
    exerciseId,
    name: exercise?.name ?? "Exercício",
    muscleGroup: exercise?.muscle_group?.name ?? null,
    sets: [] as LoggedSet[],
  };
}
