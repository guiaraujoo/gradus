"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { dayKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type WeightFormState = {
  error?: string;
  fieldErrors?: Partial<Record<"weightKg" | "measuredOn" | "notes", string[]>>;
  /** Mensagem de sucesso, com um carimbo para o aviso aparecer de novo a cada envio. */
  success?: { message: string; at: number };
  values?: { weightKg: string; measuredOn: string; notes: string };
};

const weightSchema = z.object({
  weightKg: z
    .string()
    .trim()
    .min(1, "Informe o peso.")
    .transform((value) => value.replace(",", "."))
    .refine((value) => /^\d{1,3}(\.\d{1,2})?$/.test(value), "Use números, como 72,4.")
    .transform(Number)
    .refine((value) => value >= 20 && value <= 400, "O peso precisa estar entre 20 e 400 kg."),
  measuredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data da pesagem.")
    .refine((value) => !Number.isNaN(Date.parse(value)), "Data inválida.")
    .refine((value) => value <= dayKey(new Date()), "A data não pode ser no futuro.")
    .refine((value) => value >= "1900-01-01", "Data inválida."),
  notes: z
    .string()
    .trim()
    .max(200, "Use até 200 caracteres.")
    .transform((value) => value || null),
});

function readForm(formData: FormData) {
  return {
    weightKg: String(formData.get("weightKg") ?? ""),
    measuredOn: String(formData.get("measuredOn") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };
}

function formatDay(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function refresh() {
  revalidatePath("/(app)", "layout");
}

/**
 * Registra uma pesagem. Se já houver uma no mesmo dia, ela é atualizada
 * (uma pesagem por dia).
 */
export async function saveBodyWeight(_prev: WeightFormState, formData: FormData): Promise<WeightFormState> {
  const values = readForm(formData);
  const parsed = weightSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { weightKg, measuredOn, notes } = parsed.data;

  const { data: existing } = await supabase
    .from("body_weights")
    .select("id")
    .eq("user_id", user.id)
    .eq("measured_on", measuredOn)
    .maybeSingle();

  const { error } = await supabase
    .from("body_weights")
    .upsert({ user_id: user.id, measured_on: measuredOn, weight_kg: weightKg, notes }, { onConflict: "user_id,measured_on" });
  if (error) return { error: "Não foi possível salvar a pesagem. Tente de novo.", values };

  refresh();
  return {
    success: {
      message: existing
        ? `Pesagem de ${formatDay(measuredOn)} atualizada.`
        : `Pesagem de ${formatDay(measuredOn)} registrada.`,
      at: Date.now(),
    },
    // Mantém a data escolhida; limpa peso e observação para o próximo registro
    values: { weightKg: "", measuredOn, notes: "" },
  };
}

export async function updateBodyWeight(id: string, _prev: WeightFormState, formData: FormData): Promise<WeightFormState> {
  const values = readForm(formData);
  const parsed = weightSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { weightKg, measuredOn, notes } = parsed.data;

  const { error } = await supabase
    .from("body_weights")
    .update({ weight_kg: weightKg, measured_on: measuredOn, notes })
    .eq("id", z.uuid().parse(id))
    .eq("user_id", user.id);
  if (error) {
    if (error.code === "23505") {
      return {
        fieldErrors: { measuredOn: [`Já existe uma pesagem em ${formatDay(measuredOn)}. Edite aquela ou escolha outra data.`] },
        values,
      };
    }
    return { error: "Não foi possível salvar a pesagem. Tente de novo.", values };
  }

  refresh();
  redirect("/evolucao/peso?aviso=salvo");
}

export async function deleteBodyWeight(id: string) {
  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").delete().eq("id", z.uuid().parse(id)).eq("user_id", user.id);
  if (error) throw new Error(`Erro ao excluir pesagem: ${error.message}`);
  refresh();
  redirect("/evolucao/peso?aviso=excluido");
}

export type WeekdayState = { savedAt?: number; error?: string };

/** Dia da semana de referência para as pesagens (opcional). */
export async function setWeighInWeekday(_prev: WeekdayState, formData: FormData): Promise<WeekdayState> {
  const raw = String(formData.get("weekday") ?? "");
  const parsed = z
    .union([z.literal(""), z.coerce.number().int().min(0).max(6)])
    .safeParse(raw);
  if (!parsed.success) return { error: "Dia inválido." };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ weigh_in_weekday: parsed.data === "" ? null : parsed.data })
    .eq("id", user.id);
  if (error) return { error: "Não foi possível salvar o dia." };

  refresh();
  return { savedAt: Date.now() };
}

export type GoalState = { error?: string; savedAt?: number; values?: { goalKg: string; goalDate: string } };

/**
 * Meta de peso (opcional), com prazo opcional. Campo de peso vazio, ou o botão
 * "Remover meta", apaga a meta e o prazo.
 */
export async function setWeightGoal(_prev: GoalState, formData: FormData): Promise<GoalState> {
  const remove = formData.get("intent") === "remove";
  const rawKg = remove ? "" : String(formData.get("goalKg") ?? "").trim();
  const rawDate = remove ? "" : String(formData.get("goalDate") ?? "").trim();
  const values = { goalKg: rawKg, goalDate: rawDate };

  let goal: number | null = null;
  if (rawKg !== "") {
    const value = rawKg.replace(",", ".");
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return { error: "Use números, como 70,5.", values };
    goal = Number(value);
    if (goal < 20 || goal > 400) return { error: "A meta precisa estar entre 20 e 400 kg.", values };
  }

  let date: string | null = null;
  if (rawDate !== "") {
    if (goal === null) return { error: "Informe o peso da meta.", values };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate)) || rawDate < "2000-01-01" || rawDate > "2100-12-31") {
      return { error: "Data inválida.", values };
    }
    // Um prazo já salvo pode ter passado; só um prazo novo precisa ser futuro
    if (rawDate < dayKey(new Date()) && rawDate !== String(formData.get("savedDate") ?? "")) {
      return { error: "Escolha uma data a partir de hoje.", values };
    }
    date = rawDate;
  }

  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ weight_goal_kg: goal, weight_goal_date: goal === null ? null : date })
    .eq("id", user.id);
  if (error) return { error: "Não foi possível salvar a meta.", values };

  refresh();
  return { savedAt: Date.now() };
}
