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
 * Grava uma ordem completa (arrastar e soltar). A lista enviada precisa ter
 * exatamente os mesmos itens que estão no banco; só as posições mudam.
 */
async function savePositions(
  table: "workouts" | "workout_exercises",
  rows: { id: string; position: number }[],
  orderedIds: unknown,
) {
  const ids = z.array(idSchema).max(200).parse(orderedIds);
  const current = new Set(rows.map((row) => row.id));
  if (ids.length !== current.size || new Set(ids).size !== ids.length || !ids.every((id) => current.has(id))) {
    throw new Error("A lista mudou. Recarregue a página e tente de novo.");
  }
  const positionOf = new Map(rows.map((row) => [row.id, row.position]));
  const supabase = await createClient();
  const results = await Promise.all(
    ids
      .map((id, position) => ({ id, position }))
      .filter(({ id, position }) => positionOf.get(id) !== position)
      .map(({ id, position }) => supabase.from(table).update({ position }).eq("id", id)),
  );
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

/** Nova ordem dos treinos, vinda do arrastar e soltar. */
export async function reorderWorkouts(orderedIds: string[]) {
  const user = await getSessionUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("workouts").select("id, position").eq("user_id", user.id);
  if (error) throw new Error(`Erro ao reordenar: ${error.message}`);
  await savePositions("workouts", data ?? [], orderedIds);
  refreshWorkoutPages();
}

// ---------------------------------------------------------------------------
// Exercícios dentro do treino
// ---------------------------------------------------------------------------

/** Nova ordem dos exercícios de um treino, vinda do arrastar e soltar. */
export async function reorderWorkoutExercises(workoutId: string, orderedIds: string[]) {
  const wid = idSchema.parse(workoutId);
  const supabase = await createClient();
  // O RLS só devolve linhas de treinos do próprio usuário
  const { data, error } = await supabase.from("workout_exercises").select("id, position").eq("workout_id", wid);
  if (error) throw new Error(`Erro ao reordenar: ${error.message}`);
  await savePositions("workout_exercises", data ?? [], orderedIds);
  refreshWorkoutPages();
}

const exerciseIdsSchema = z
  .array(idSchema)
  .min(1, "Selecione pelo menos um exercício.")
  .max(30, "Selecione no máximo 30 exercícios por vez.");

/** Coloca os exercícios no fim do treino. Os que já estão nele são ignorados. */
async function insertExercises(workoutId: string, exerciseIds: string[]): Promise<string | null> {
  const supabase = await createClient();
  const { data: existing, error: existingError } = await supabase
    .from("workout_exercises")
    .select("exercise_id, position")
    .eq("workout_id", workoutId);
  if (existingError) return "Não foi possível adicionar os exercícios. Tente novamente.";

  const alreadyIn = new Set((existing ?? []).map((row) => row.exercise_id));
  const toAdd = [...new Set(exerciseIds)].filter((exerciseId) => !alreadyIn.has(exerciseId));
  let nextPosition = Math.max(-1, ...(existing ?? []).map((row) => row.position)) + 1;

  if (toAdd.length > 0) {
    const { error } = await supabase.from("workout_exercises").insert(
      toAdd.map((exerciseId) => ({
        workout_id: workoutId,
        exercise_id: exerciseId,
        position: nextPosition++,
        target_sets: 3,
      })),
    );
    if (error) return "Não foi possível adicionar os exercícios. Tente novamente.";
  }
  return null;
}

export async function addExercisesToWorkout(
  workoutId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.parse(workoutId);
  const parsed = exerciseIdsSchema.safeParse(formData.getAll("exerciseIds"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Seleção inválida." };
  }

  const error = await insertExercises(id, parsed.data);
  if (error) return { error };

  refreshWorkoutPages();
  redirect(`/treinos/${id}`);
}

/**
 * Durante um treino em andamento: os exercícios entram no treino (ficam para
 * as próximas vezes) e já aparecem na sessão, sem precisar sair dela.
 */
export async function addExercisesFromSession(
  sessionId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.parse(sessionId);
  const parsed = exerciseIdsSchema.safeParse(formData.getAll("exerciseIds"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Seleção inválida." };
  }

  const user = await getSessionUser();
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("workout_sessions")
    .select("workout_id, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!session?.workout_id || session.status !== "in_progress") {
    return { error: "Este treino não está mais em andamento." };
  }

  const error = await insertExercises(session.workout_id, parsed.data);
  if (error) return { error };

  refreshWorkoutPages();
  redirect(`/sessoes/${id}?aviso=exercicio`);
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
