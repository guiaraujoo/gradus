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
