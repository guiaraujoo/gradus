import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

/*
 * Camada de acesso a dados dos treinos (F02).
 * O RLS do banco já garante que cada usuário só vê os próprios treinos;
 * mesmo assim filtramos por user_id para deixar a intenção explícita.
 * Quem chamar estas funções precisa estar dentro de um <Suspense>.
 */

export type MuscleGroup = { id: number; name: string };

export type WorkoutSummary = {
  id: string;
  name: string;
  description: string | null;
  exerciseCount: number;
  muscleGroups: string[];
};

export type WorkoutExerciseItem = {
  id: string;
  position: number;
  targetSets: number | null;
  targetReps: string | null;
  notes: string | null;
  exercise: {
    id: string;
    name: string;
    muscleGroup: string | null;
    machine: string | null;
  };
};

export type WorkoutDetail = {
  id: string;
  name: string;
  description: string | null;
  exercises: WorkoutExerciseItem[];
};

export type CatalogExercise = {
  id: string;
  name: string;
  category: string;
  muscleGroupId: number | null;
  muscleGroup: string | null;
  machine: string | null;
  isCustom: boolean;
};

type NamedRelation = { name: string } | null;

export async function getWorkouts(): Promise<WorkoutSummary[]> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workouts")
    .select(
      "id, name, description, position, workout_exercises(exercise:exercises(muscle_group:muscle_groups(name)))",
    )
    .eq("user_id", user.id)
    .order("position")
    .order("created_at");

  if (error) throw new Error(`Erro ao carregar treinos: ${error.message}`);

  return (data ?? []).map((workout) => {
    const items = (workout.workout_exercises ?? []) as {
      exercise: { muscle_group: NamedRelation } | null;
    }[];
    const groups = new Set<string>();
    for (const item of items) {
      const group = item.exercise?.muscle_group?.name;
      if (group) groups.add(group);
    }
    return {
      id: workout.id,
      name: workout.name,
      description: workout.description,
      exerciseCount: items.length,
      muscleGroups: [...groups],
    };
  });
}

export async function getWorkout(id: string): Promise<WorkoutDetail | null> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workouts")
    .select(
      `id, name, description,
       workout_exercises(
         id, position, target_sets, target_reps, notes,
         exercise:exercises(id, name, muscle_group:muscle_groups(name), machine:machines(name))
       )`,
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .order("position", { referencedTable: "workout_exercises" })
    .maybeSingle();

  // 22P02 = id com formato inválido: tratamos como "não encontrado"
  if (error && error.code !== "22P02") {
    throw new Error(`Erro ao carregar treino: ${error.message}`);
  }
  if (!data) return null;

  type Row = {
    id: string;
    position: number;
    target_sets: number | null;
    target_reps: string | null;
    notes: string | null;
    exercise: {
      id: string;
      name: string;
      muscle_group: NamedRelation;
      machine: NamedRelation;
    };
  };

  return {
    id: data.id,
    name: data.name,
    description: data.description,
    exercises: ((data.workout_exercises ?? []) as Row[]).map((row) => ({
      id: row.id,
      position: row.position,
      targetSets: row.target_sets,
      targetReps: row.target_reps,
      notes: row.notes,
      exercise: {
        id: row.exercise.id,
        name: row.exercise.name,
        muscleGroup: row.exercise.muscle_group?.name ?? null,
        machine: row.exercise.machine?.name ?? null,
      },
    })),
  };
}

/** Catálogo geral + exercícios personalizados do usuário (o RLS filtra). */
export async function getExerciseCatalog(): Promise<{
  exercises: CatalogExercise[];
  muscleGroups: MuscleGroup[];
}> {
  await getCurrentUser();
  const supabase = await createClient();

  const [exercisesResult, groupsResult] = await Promise.all([
    supabase
      .from("exercises")
      .select(
        "id, name, category, owner_id, muscle_group_id, muscle_group:muscle_groups(name), machine:machines(name)",
      )
      .is("archived_at", null)
      .order("name"),
    supabase.from("muscle_groups").select("id, name").order("id"),
  ]);

  if (exercisesResult.error) {
    throw new Error(`Erro ao carregar exercícios: ${exercisesResult.error.message}`);
  }
  if (groupsResult.error) {
    throw new Error(`Erro ao carregar grupos musculares: ${groupsResult.error.message}`);
  }

  return {
    exercises: (exercisesResult.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      muscleGroupId: row.muscle_group_id,
      muscleGroup: (row.muscle_group as NamedRelation)?.name ?? null,
      machine: (row.machine as NamedRelation)?.name ?? null,
      isCustom: row.owner_id !== null,
    })),
    muscleGroups: groupsResult.data ?? [],
  };
}
