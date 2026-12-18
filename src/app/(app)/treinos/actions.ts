"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/*
 * Server Actions do gerenciamento de treinos (F02).
 * Toda ação valida a entrada com Zod e depende do RLS do banco para garantir
 * que o usuário só altere os próprios treinos.
 */

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  savedAt?: number;
  /** Valores enviados, para o formulário não ser limpo após um erro. */
  values?: Record<string, string>;
};

const idSchema = z.uuid("Identificador inválido.");
const directionSchema = z.enum(["up", "down"]);

const workoutSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Dê um nome ao treino.")
    .max(80, "Use no máximo 80 caracteres."),
  description: z
    .string()
    .trim()
    .max(300, "Use no máximo 300 caracteres.")
    .transform((value) => value || null),
});

const targetsSchema = z.object({
  targetSets: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(
      z
        .number({ error: "Informe um número." })
        .int("Use um número inteiro.")
        .min(1, "Mínimo de 1 série.")
        .max(20, "Máximo de 20 séries.")
        .nullable(),
    ),
  targetReps: z
    .string()
    .trim()
    .max(20, "Use no máximo 20 caracteres.")
    .transform((value) => value || null),
});

/**
 * Atualiza as telas da área logada depois de uma alteração.
 * Com type "layout", o caminho é o do arquivo dentro de app/ e precisa
 * incluir o grupo de rotas: "/(app)" cobre /treinos, /treinos/[id], /inicio...
 */
function refreshWorkoutPages() {
  revalidatePath("/(app)", "layout");
}

function fieldsFrom(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, String(formData.get(key) ?? "")]));
}

/**
 * Reordena uma lista trocando o item de lugar com o vizinho e grava as novas
 * posições (0, 1, 2...) apenas nas linhas que mudaram.
 */
async function swapPosition(
  table: "workouts" | "workout_exercises",
  rows: { id: string; position: number }[],
  id: string,
  direction: "up" | "down",
) {
  const index = rows.findIndex((row) => row.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= rows.length) return;

  const reordered = [...rows];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];

  const supabase = await createClient();
  const updates = reordered
    .map((row, position) => ({ id: row.id, position, changed: row.position !== position }))
    .filter((row) => row.changed)
    .map((row) => supabase.from(table).update({ position: row.position }).eq("id", row.id));

  const results = await Promise.all(updates);
  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(`Erro ao reordenar: ${failed.error.message}`);
}

// ---------------------------------------------------------------------------
// Treinos
// ---------------------------------------------------------------------------

export async function createWorkout(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = fieldsFrom(formData, ["name", "description"]);
  const parsed = workoutSchema.safeParse(values);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const user = await getSessionUser();
  const supabase = await createClient();

  // Novo treino vai para o fim da lista
  const { count } = await supabase
    .from("workouts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  const { data, error } = await supabase
    .from("workouts")
    .insert({ ...parsed.data, user_id: user.id, position: count ?? 0 })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "Não foi possível criar o treino. Tente novamente.", values };
  }

  refreshWorkoutPages();
  redirect(`/treinos/${data.id}`);
}

export async function updateWorkout(
  workoutId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.parse(workoutId);
  const values = fieldsFrom(formData, ["name", "description"]);
  const parsed = workoutSchema.safeParse(values);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("workouts").update(parsed.data).eq("id", id);

  if (error) {
    return { error: "Não foi possível salvar as alterações. Tente novamente.", values };
  }

  refreshWorkoutPages();
  redirect(`/treinos/${id}`);
}

export async function deleteWorkout(workoutId: string) {
  const id = idSchema.parse(workoutId);
  const supabase = await createClient();

  // As sessões já registradas continuam no histórico (workout_id vira null)
  const { error } = await supabase.from("workouts").delete().eq("id", id);
  if (error) throw new Error(`Erro ao excluir treino: ${error.message}`);

  refreshWorkoutPages();
  redirect("/treinos");
}

export async function moveWorkout(workoutId: string, direction: "up" | "down") {
  const id = idSchema.parse(workoutId);
  const dir = directionSchema.parse(direction);
  const user = await getSessionUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workouts")
    .select("id, position")
    .eq("user_id", user.id)
    .order("position")
    .order("created_at");
  if (error) throw new Error(`Erro ao reordenar: ${error.message}`);

  await swapPosition("workouts", data ?? [], id, dir);
  refreshWorkoutPages();
}

// ---------------------------------------------------------------------------
// Exercícios dentro do treino
// ---------------------------------------------------------------------------

export async function addExercisesToWorkout(
  workoutId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.parse(workoutId);
  const parsed = z
    .array(idSchema)
    .min(1, "Selecione pelo menos um exercício.")
    .max(30, "Selecione no máximo 30 exercícios por vez.")
    .safeParse(formData.getAll("exerciseIds"));

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Seleção inválida." };
  }

  const supabase = await createClient();
  const { data: existing, error: existingError } = await supabase
    .from("workout_exercises")
    .select("exercise_id, position")
    .eq("workout_id", id);

  if (existingError) {
    return { error: "Não foi possível adicionar os exercícios. Tente novamente." };
  }

  // Ignora exercícios que já estão no treino
  const alreadyIn = new Set((existing ?? []).map((row) => row.exercise_id));
  const toAdd = [...new Set(parsed.data)].filter((exerciseId) => !alreadyIn.has(exerciseId));
  let nextPosition = Math.max(-1, ...(existing ?? []).map((row) => row.position)) + 1;

  if (toAdd.length > 0) {
    const { error } = await supabase.from("workout_exercises").insert(
      toAdd.map((exerciseId) => ({
        workout_id: id,
        exercise_id: exerciseId,
        position: nextPosition++,
        target_sets: 3,
      })),
    );
    if (error) {
      return { error: "Não foi possível adicionar os exercícios. Tente novamente." };
    }
  }

  refreshWorkoutPages();
  redirect(`/treinos/${id}`);
}

export async function updateWorkoutExerciseTargets(
  workoutExerciseId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.parse(workoutExerciseId);
  const values = fieldsFrom(formData, ["targetSets", "targetReps"]);
  const parsed = targetsSchema.safeParse(values);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_exercises")
    .update({ target_sets: parsed.data.targetSets, target_reps: parsed.data.targetReps })
    .eq("id", id);

  if (error) return { error: "Não foi possível salvar.", values };

  refreshWorkoutPages();
  return { savedAt: Date.now(), values };
}

export async function removeWorkoutExercise(workoutExerciseId: string) {
  const id = idSchema.parse(workoutExerciseId);
  const supabase = await createClient();

  const { error } = await supabase.from("workout_exercises").delete().eq("id", id);
  if (error) throw new Error(`Erro ao remover exercício: ${error.message}`);

  refreshWorkoutPages();
}

export async function moveWorkoutExercise(
  workoutId: string,
  workoutExerciseId: string,
  direction: "up" | "down",
) {
  const wid = idSchema.parse(workoutId);
  const id = idSchema.parse(workoutExerciseId);
  const dir = directionSchema.parse(direction);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workout_exercises")
    .select("id, position")
    .eq("workout_id", wid)
    .order("position");
  if (error) throw new Error(`Erro ao reordenar: ${error.message}`);

  await swapPosition("workout_exercises", data ?? [], id, dir);
  refreshWorkoutPages();
}
