import "server-only";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { PERIODS, type Period } from "@/lib/data/progress";
import { dayKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type BodyWeight = {
  id: string;
  /** "2026-12-17" */
  measuredOn: string;
  weightKg: number;
  notes: string | null;
};

type Row = { id: string; measured_on: string; weight_kg: number; notes: string | null };

function toBodyWeight(row: Row): BodyWeight {
  return { id: row.id, measuredOn: row.measured_on, weightKg: Number(row.weight_kg), notes: row.notes };
}

export type BodyWeightOverview = {
  today: string;
  /** Dias de pesagem: 0 = domingo ... 6 = sábado (vazio = sem dia fixo). */
  weighInWeekdays: number[];
  /** Meta de peso em kg; null = sem meta. */
  goalKg: number | null;
  /** Prazo da meta ("2027-03-30"); null = sem prazo. */
  goalDate: string | null;
  /** Primeira pesagem de todo o histórico: ponto de partida da meta. */
  first: BodyWeight | null;
  /** As duas pesagens mais recentes, de todo o histórico. */
  latest: BodyWeight | null;
  previous: BodyWeight | null;
  total: number;
  /** Pesagens do período, da mais recente para a mais antiga. */
  records: BodyWeight[];
};

/** Limite de linhas por consulta do Supabase. */
const MAX_RECORDS = 1000;

export async function getBodyWeightOverview(period: Period): Promise<BodyWeightOverview> {
  const user = await getSessionUser();
  const supabase = await createClient();
  const today = dayKey(new Date());

  const days = PERIODS.find((item) => item.value === period)?.days ?? null;
  let recordsQuery = supabase
    .from("body_weights")
    .select("id, measured_on, weight_kg, notes")
    .eq("user_id", user.id)
    .order("measured_on", { ascending: false })
    .limit(MAX_RECORDS);
  if (days !== null) {
    const since = new Date(`${today}T12:00:00Z`);
    since.setUTCDate(since.getUTCDate() - days);
    recordsQuery = recordsQuery.gte("measured_on", since.toISOString().slice(0, 10));
  }

  const [profile, recent, total, records, first] = await Promise.all([
    supabase.from("profiles").select("weigh_in_weekdays, weight_goal_kg, weight_goal_date").eq("id", user.id).maybeSingle(),
    supabase
      .from("body_weights")
      .select("id, measured_on, weight_kg, notes")
      .eq("user_id", user.id)
      .order("measured_on", { ascending: false })
      .limit(2),
    supabase.from("body_weights").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    recordsQuery,
    supabase
      .from("body_weights")
      .select("id, measured_on, weight_kg, notes")
      .eq("user_id", user.id)
      .order("measured_on", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  for (const result of [profile, recent, total, records, first]) {
    if (result.error) throw new Error(`Erro ao carregar peso corporal: ${result.error.message}`);
  }

  const recentRows = (recent.data ?? []).map(toBodyWeight);
  return {
    today,
    weighInWeekdays: profile.data?.weigh_in_weekdays ?? [],
    goalKg: profile.data?.weight_goal_kg == null ? null : Number(profile.data.weight_goal_kg),
    goalDate: profile.data?.weight_goal_date ?? null,
    first: first.data ? toBodyWeight(first.data) : null,
    latest: recentRows[0] ?? null,
    previous: recentRows[1] ?? null,
    total: total.count ?? 0,
    records: (records.data ?? []).map(toBodyWeight),
  };
}

export async function getBodyWeight(id: string): Promise<(BodyWeight & { today: string }) | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const user = await getSessionUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("body_weights")
    .select("id, measured_on, weight_kg, notes")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Erro ao carregar pesagem: ${error.message}`);
  return data ? { ...toBodyWeight(data), today: dayKey(new Date()) } : null;
}
