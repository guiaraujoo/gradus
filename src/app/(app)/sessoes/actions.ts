"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid("Identificador inválido.");

function refreshAppPages() {
  revalidatePath("/(app)", "layout");
}

/**
 * Inicia uma sessão a partir de um treino (F07). Só pode haver uma sessão em
 * andamento: se já existir, o usuário é levado até ela em vez de criar outra.
 */
export async function startSession(workoutId: string) {
  const id = idSchema.parse(workoutId);
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data: active } = await supabase
    .from("workout_sessions")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .limit(1)
    .maybeSingle();

  if (active) redirect(`/sessoes/${active.id}`);

  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .select("id, name")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (workoutError || !workout) throw new Error("Treino não encontrado.");

  const { data: session, error } = await supabase
    .from("workout_sessions")
    .insert({ user_id: user.id, workout_id: workout.id, workout_name: workout.name })
    .select("id")
    .single();
  if (error || !session) throw new Error(`Erro ao iniciar sessão: ${error?.message}`);

  refreshAppPages();
  redirect(`/sessoes/${session.id}`);
}

// ---------------------------------------------------------------------------
// Séries (F04)
//
// Chamadas direto do componente da sessão, que guarda as alterações no
// aparelho e envia uma a uma. Por isso devolvem um resultado em vez de lançar
// erro, e o id da série é gerado no cliente: reenviar a mesma série não
// duplica o registro.
// ---------------------------------------------------------------------------

export type SetResult = { ok: true } | { ok: false; error: string };

const setSchema = z.object({
  id: idSchema,
  sessionId: idSchema,
  exerciseId: idSchema,
  setNumber: z.int().min(1).max(999),
  reps: z.int("Informe as repetições.").min(0, "Repetições inválidas.").max(1000, "Repetições demais."),
  weightKg: z
    .number("Carga inválida.")
    .min(0, "A carga não pode ser negativa.")
    .max(9999, "Carga alta demais.")
    .transform((value) => Math.round(value * 100) / 100),
  notes: z
    .string()
    .trim()
    .max(200, "Use até 200 caracteres na observação.")
    .nullable()
    .transform((value) => value || null),
});

export type SetInput = z.input<typeof setSchema>;

export async function saveSessionSet(input: SetInput): Promise<SetResult> {
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Série inválida." };
  }

  const user = await getCurrentUser();
  const supabase = await createClient();
  const set = parsed.data;

  const { error } = await supabase.from("session_sets").upsert(
    {
      id: set.id,
      session_id: set.sessionId,
      user_id: user.id,
      exercise_id: set.exerciseId,
      set_number: set.setNumber,
      reps: set.reps,
      weight_kg: set.weightKg,
      notes: set.notes,
    },
    { onConflict: "id" },
  );

  if (error) {
    if (error.code === "23505") return { ok: false, error: "Essa série já foi registrada em outro aparelho." };
    if (error.code === "P0001" || error.code === "23503" || error.code === "42501") {
      return { ok: false, error: "Sessão ou exercício não encontrado." };
    }
    return { ok: false, error: "Não foi possível salvar a série." };
  }
  return { ok: true };
}

export async function deleteSessionSet(setId: string): Promise<SetResult> {
  const id = idSchema.safeParse(setId);
  if (!id.success) return { ok: false, error: "Série inválida." };

  const user = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("session_sets").delete().eq("id", id.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Não foi possível excluir a série." };
  return { ok: true };
}

/** Atualiza dashboard e histórico depois de corrigir um treino já finalizado. */
export async function refreshAfterSetChanges() {
  refreshAppPages();
}

export async function finishSession(sessionId: string) {
  const id = idSchema.parse(sessionId);
  const supabase = await createClient();

  const { error } = await supabase
    .from("workout_sessions")
    .update({ status: "finished", finished_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "in_progress");
  if (error) throw new Error(`Erro ao finalizar sessão: ${error.message}`);

  refreshAppPages();
  redirect("/inicio");
}

/** Descarta a sessão em andamento (e as séries registradas nela). */
export async function discardSession(sessionId: string) {
  const id = idSchema.parse(sessionId);
  const supabase = await createClient();

  const { error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", id)
    .eq("status", "in_progress");
  if (error) throw new Error(`Erro ao descartar sessão: ${error.message}`);

  refreshAppPages();
  redirect("/inicio");
}
