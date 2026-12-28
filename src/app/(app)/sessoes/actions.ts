"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { fromLocalInput } from "@/lib/dates";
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
  const user = await getSessionUser();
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

  // Dois toques seguidos (ou outro aparelho) já iniciaram uma sessão: vai para ela
  if (error?.code === "23505") {
    const { data: started } = await supabase
      .from("workout_sessions")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "in_progress")
      .limit(1)
      .maybeSingle();
    if (started) redirect(`/sessoes/${started.id}`);
  }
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
  repsInReserve: z.int().min(0).max(3).nullable().optional().transform((value) => value ?? null),
});

export type SetInput = z.input<typeof setSchema>;

export async function saveSessionSet(input: SetInput): Promise<SetResult> {
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Série inválida." };
  }

  const user = await getSessionUser();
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
      reps_in_reserve: set.repsInReserve,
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

  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase.from("session_sets").delete().eq("id", id.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Não foi possível excluir a série." };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tirar um exercício só do treino de hoje
//
// A ficha do treino não muda: o exercício volta na próxima sessão. As séries
// dele registradas nesta sessão são apagadas.
// ---------------------------------------------------------------------------

async function changeSkipped(sessionId: string, exerciseId: string, skip: boolean): Promise<SetResult> {
  const ids = z.object({ sessionId: idSchema, exerciseId: idSchema }).safeParse({ sessionId, exerciseId });
  if (!ids.success) return { ok: false, error: "Exercício inválido." };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("workout_sessions")
    .select("id, status, skipped_exercise_ids")
    .eq("id", ids.data.sessionId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!session) return { ok: false, error: "Sessão não encontrada." };
  if (session.status !== "in_progress") return { ok: false, error: "Este treino já foi finalizado." };

  if (skip) {
    const { error } = await supabase
      .from("session_sets")
      .delete()
      .eq("session_id", session.id)
      .eq("exercise_id", ids.data.exerciseId)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: "Não foi possível tirar o exercício." };
  }

  const current = new Set(session.skipped_exercise_ids ?? []);
  if (skip) current.add(ids.data.exerciseId);
  else current.delete(ids.data.exerciseId);
  const { error } = await supabase
    .from("workout_sessions")
    .update({ skipped_exercise_ids: [...current] })
    .eq("id", session.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: skip ? "Não foi possível tirar o exercício." : "Não foi possível trazer o exercício de volta." };

  revalidatePath(`/sessoes/${session.id}`);
  return { ok: true };
}

/** Tira o exercício só desta sessão, apagando as séries dele registradas nela. */
export async function skipSessionExercise(sessionId: string, exerciseId: string) {
  return changeSkipped(sessionId, exerciseId, true);
}

/** Traz de volta um exercício tirado da sessão. */
export async function restoreSessionExercise(sessionId: string, exerciseId: string) {
  return changeSkipped(sessionId, exerciseId, false);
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
  // Tela de conclusão, com o resumo e as conquistas do treino
  redirect(`/sessoes/${id}?concluido=1`);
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

// ---------------------------------------------------------------------------
// Correção de treinos finalizados (F10)
// ---------------------------------------------------------------------------

export type SessionFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

const sessionEditSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe o horário."),
    duration: z.coerce
      .number("Informe a duração em minutos.")
      .int("Use minutos inteiros.")
      .min(1, "A duração precisa ser de pelo menos 1 minuto.")
      .max(600, "Duração longa demais (máximo 10 h)."),
    notes: z
      .string()
      .trim()
      .max(300, "Use até 300 caracteres.")
      .transform((value) => value || null),
  })
  .transform((data) => {
    const startedAt = fromLocalInput(`${data.date}T${data.time}`);
    return { ...data, startedAt, finishedAt: new Date(startedAt.getTime() + data.duration * 60_000) };
  })
  .refine((data) => !Number.isNaN(data.startedAt.getTime()), { message: "Data inválida.", path: ["date"], abort: true })
  // Pequena folga para relógios um pouco adiantados
  .refine((data) => data.finishedAt.getTime() <= Date.now() + 5 * 60_000, {
    message: "O treino não pode terminar no futuro.",
    path: ["date"],
  });

/** Corrige data, horário, duração e observação de um treino finalizado. */
export async function updateSession(
  sessionId: string,
  _prev: SessionFormState,
  formData: FormData,
): Promise<SessionFormState> {
  const id = idSchema.parse(sessionId);
  const values = {
    date: String(formData.get("date") ?? ""),
    time: String(formData.get("time") ?? ""),
    duration: String(formData.get("duration") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };
  const parsed = sessionEditSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update({
      started_at: parsed.data.startedAt.toISOString(),
      finished_at: parsed.data.finishedAt.toISOString(),
      notes: parsed.data.notes,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "finished")
    .select("id");
  if (error) return { error: "Não foi possível salvar. Tente novamente.", values };
  if (data.length === 0) return { error: "Treino não encontrado ou ainda em andamento.", values };

  refreshAppPages();
  redirect(`/sessoes/${id}?aviso=salvo`);
}

/** Exclui um treino finalizado e todas as séries dele. */
export async function deleteSession(sessionId: string) {
  const id = idSchema.parse(sessionId);
  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "finished");
  if (error) throw new Error(`Erro ao excluir treino: ${error.message}`);

  refreshAppPages();
  redirect("/historico?aviso=excluido");
}
