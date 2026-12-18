"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { MODALITY_VALUES, modalityConfig } from "@/lib/cardio";
import { fromLocalInput } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type CardioFormState = {
  error?: string;
  /** Chaves como "durationMinutes" ou "segments.1.speedKmh". */
  fieldErrors?: Record<string, string>;
};

/** "12,5" → 12.5; "" → null; texto inválido → NaN (recusado pelo schema). */
const decimal = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : Number(value.replace(",", "."))));

const optional = (check: z.ZodNumber) =>
  decimal.pipe(z.union([z.null(), check]));

const segmentSchema = z.object({
  durationMinutes: optional(z.number("Use um número.").positive("A duração precisa ser maior que zero.").max(1440, "Duração longa demais.")),
  speedKmh: optional(z.number("Use um número.").min(0, "Velocidade inválida.").max(80, "Velocidade alta demais.")),
  inclinePercent: optional(z.number("Use um número.").min(-10, "Inclinação inválida.").max(40, "Inclinação alta demais.")),
  intensity: optional(z.number("Use um número.").int("Use um número inteiro.").min(0, "Nível inválido.").max(30, "Use um nível de 0 a 30.")),
});

const cardioSchema = z.object({
  modality: z.enum(MODALITY_VALUES, "Escolha a modalidade."),
  performedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Informe a data e a hora.")
    .transform(fromLocalInput)
    .refine((date) => !Number.isNaN(date.getTime()), "Data inválida.")
    .refine((date) => date.getTime() <= Date.now() + 5 * 60_000, "A data não pode ser no futuro."),
  durationMinutes: decimal.pipe(
    z.union([z.null(), z.number("Use um número.").positive("A duração precisa ser maior que zero.").max(1440, "Duração longa demais.")]),
  ),
  distanceKm: optional(z.number("Use um número.").min(0, "Distância inválida.").max(1000, "Distância longa demais.")),
  notes: z
    .string()
    .trim()
    .max(300, "Use até 300 caracteres.")
    .transform((value) => value || null),
  segments: z.array(segmentSchema).max(30, "Use até 30 mudanças de ritmo."),
});

function parse(formData: FormData) {
  let rawSegments: unknown = [];
  try {
    rawSegments = JSON.parse(String(formData.get("segments") ?? "[]"));
  } catch {
    rawSegments = [];
  }
  const parsed = cardioSchema.safeParse({
    modality: formData.get("modality") ?? "",
    performedAt: formData.get("performedAt") ?? "",
    durationMinutes: formData.get("durationMinutes") ?? "",
    distanceKm: formData.get("distanceKm") ?? "",
    notes: formData.get("notes") ?? "",
    segments: rawSegments,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors } as const;
  }

  const data = parsed.data;
  const config = modalityConfig(data.modality);

  // Só os campos que a modalidade usa; trechos vazios são descartados
  const segments = data.segments
    .map((segment) => ({
      durationMinutes: segment.durationMinutes,
      speedKmh: config.speed ? segment.speedKmh : null,
      inclinePercent: config.incline ? segment.inclinePercent : null,
      intensity: config.level ? segment.intensity : null,
    }))
    .filter((segment) => segment.speedKmh !== null || segment.inclinePercent !== null || segment.intensity !== null || segment.durationMinutes !== null);

  const fieldErrors: Record<string, string> = {};
  let duration = data.durationMinutes;
  if (segments.length > 1) {
    // Com mudanças de ritmo, cada trecho tem duração e o total é a soma
    data.segments.forEach((segment, index) => {
      if (segment.durationMinutes === null) fieldErrors[`segments.${index}.durationMinutes`] = "Informe quantos minutos.";
    });
    duration = segments.reduce((total, segment) => total + (segment.durationMinutes ?? 0), 0);
  }
  if (duration === null) fieldErrors.durationMinutes = "Informe a duração.";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors } as const;

  return {
    data: {
      modality: data.modality,
      performed_at: data.performedAt.toISOString(),
      duration_minutes: Math.round(duration! * 100) / 100,
      distance_km: config.distance ? data.distanceKm : null,
      notes: data.notes,
    },
    segments: segments.length === 1 ? [{ ...segments[0], durationMinutes: null }] : segments,
  } as const;
}

async function saveIntervals(
  supabase: Awaited<ReturnType<typeof createClient>>,
  cardioId: string,
  segments: { durationMinutes: number | null; speedKmh: number | null; inclinePercent: number | null; intensity: number | null }[],
) {
  if (segments.length === 0) return null;
  const { error } = await supabase.from("cardio_intervals").insert(
    segments.map((segment, position) => ({
      cardio_session_id: cardioId,
      position,
      duration_minutes: segment.durationMinutes,
      speed_kmh: segment.speedKmh,
      incline_percent: segment.inclinePercent,
      intensity: segment.intensity,
    })),
  );
  return error;
}

function refresh() {
  revalidatePath("/(app)", "layout");
}

export async function createCardio(_prev: CardioFormState, formData: FormData): Promise<CardioFormState> {
  const result = parse(formData);
  if ("fieldErrors" in result) return { fieldErrors: result.fieldErrors };

  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: cardio, error } = await supabase
    .from("cardio_sessions")
    .insert({ ...result.data, user_id: user.id })
    .select("id")
    .single();
  if (error || !cardio) return { error: "Não foi possível salvar o cardio. Tente de novo." };

  const intervalsError = await saveIntervals(supabase, cardio.id, result.segments);
  if (intervalsError) {
    // Sem as mudanças de ritmo o registro ficaria incompleto: desfaz
    await supabase.from("cardio_sessions").delete().eq("id", cardio.id);
    return { error: "Não foi possível salvar as mudanças de ritmo. Tente de novo." };
  }

  refresh();
  redirect(`/cardio/${cardio.id}?aviso=registrado`);
}

export async function updateCardio(id: string, _prev: CardioFormState, formData: FormData): Promise<CardioFormState> {
  const cardioId = z.uuid().parse(id);
  const result = parse(formData);
  if ("fieldErrors" in result) return { fieldErrors: result.fieldErrors };

  const user = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("cardio_sessions").update(result.data).eq("id", cardioId).eq("user_id", user.id);
  if (error) return { error: "Não foi possível salvar o cardio. Tente de novo." };

  // Substitui as mudanças de ritmo
  const { error: deleteError } = await supabase.from("cardio_intervals").delete().eq("cardio_session_id", cardioId);
  const intervalsError = deleteError ?? (await saveIntervals(supabase, cardioId, result.segments));
  if (intervalsError) return { error: "Não foi possível salvar as mudanças de ritmo. Tente de novo." };

  refresh();
  redirect(`/cardio/${cardioId}?aviso=salvo`);
}

export async function deleteCardio(id: string) {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("cardio_sessions")
    .delete()
    .eq("id", z.uuid().parse(id))
    .eq("user_id", user.id);
  if (error) throw new Error(`Erro ao excluir cardio: ${error.message}`);
  refresh();
  redirect("/historico/cardio?aviso=excluido");
}
