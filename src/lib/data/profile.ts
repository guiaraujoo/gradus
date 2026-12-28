import "server-only";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  createdAt: string;
  /** Dias de pesagem: 0 = domingo ... 6 = sábado (vazio = sem dia fixo). */
  weighInWeekdays: number[];
  /** Meta de dias de treino por semana (null = sem meta). */
  weeklyGoalDays: number | null;
};

/** Perfil completo do usuário logado (F09). */
export async function getProfile(): Promise<Profile> {
  const user = await getSessionUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("name, role, created_at, weigh_in_weekdays, weekly_goal_days")
    .eq("id", user.id)
    .single();
  if (error) throw new Error(`Erro ao carregar perfil: ${error.message}`);
  return {
    ...user,
    name: data.name ?? "",
    role: data.role === "admin" ? "admin" : "user",
    createdAt: data.created_at,
    weighInWeekdays: data.weigh_in_weekdays ?? [],
    weeklyGoalDays: data.weekly_goal_days,
  };
}

/** Totais da conta, para o resumo do perfil. */
export async function getProfileTotals() {
  const user = await getSessionUser();
  const supabase = await createClient();
  const count = { count: "exact", head: true } as const;
  const [sessions, cardio, weights] = await Promise.all([
    supabase.from("workout_sessions").select("id", count).eq("user_id", user.id).eq("status", "finished"),
    supabase.from("cardio_sessions").select("id", count).eq("user_id", user.id),
    supabase.from("body_weights").select("id", count).eq("user_id", user.id),
  ]);
  for (const result of [sessions, cardio, weights]) {
    if (result.error) throw new Error(`Erro ao carregar totais: ${result.error.message}`);
  }
  return { sessions: sessions.count ?? 0, cardio: cardio.count ?? 0, weights: weights.count ?? 0 };
}

/** E-mail novo aguardando confirmação, se houver (lido do Supabase Auth). */
export async function getPendingEmail(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.new_email ?? null;
}
