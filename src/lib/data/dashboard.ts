import "server-only";
import { cardioLabel } from "@/lib/cardio";
import { getCurrentUser, getSessionUser } from "@/lib/auth";
import { addDays, currentWeek, dayKey, daysBetweenKeys, monthKey, shiftMonth, weekStartKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getWorkouts, type WorkoutSummary } from "./workouts";

/*
 * Dados do Dashboard (F07). Tudo vem dos registros do próprio usuário
 * (filtro por user_id + RLS). Quem chamar precisa estar dentro de <Suspense>.
 */

export type ActiveSession = { id: string; workoutName: string; startedAt: string };

export type Activity =
  | {
      kind: "treino";
      id: string;
      title: string;
      startedAt: string;
      finishedAt: string | null;
      sets: number;
    }
  | {
      kind: "cardio";
      id: string;
      modality: string;
      title: string;
      startedAt: string;
      durationMinutes: number;
    };

export type Dashboard = {
  firstName: string;
  now: Date;
  workouts: WorkoutSummary[];
  suggestedWorkoutId: string | null;
  activeSession: ActiveSession | null;
  week: { days: string[]; todayKey: string; trainedDays: string[] };
  stats: {
    sessionsThisWeek: number;
    volumeThisWeekKg: number;
    totalSessions: number;
    lastSessionAt: string | null;
    bodyWeightKg: number | null;
    bodyWeightDeltaKg: number | null;
  };
  activities: Activity[];
  /** Meta de dias por semana e semanas seguidas batendo a meta (null = sem meta). */
  goal: { days: number; doneThisWeek: number; met: boolean; streakWeeks: number } | null;
  /** Dias desde o último treino ou cardio (null = nunca treinou). */
  daysSinceLastActivity: number | null;
  /** Mês anterior com atividade, para o resumo mensal: "2026-11" (só na primeira semana do mês). */
  lastMonthReport: string | null;
};

/** Semanas de histórico usadas para contar a sequência da meta. */
const STREAK_WEEKS = 26;


export async function getDashboard(): Promise<Dashboard> {
  const user = await getSessionUser();
  const supabase = await createClient();

  // connection() já foi chamado em createClient: dá para ler o relógio aqui
  const now = new Date();
  const week = currentWeek(now);

  // O nome vem do perfil: busca junto com os dados, sem atrasar as consultas.
  const historyStart = new Date(Date.parse(week.startsAt.toISOString()) - STREAK_WEEKS * 7 * 86_400_000).toISOString();
  const [profile, workouts, active, recent, weekSessions, total, weights, cardio, weekCardio, goalRow, pastSessions, pastCardio] = await Promise.all([
    getCurrentUser(),
    getWorkouts(),
    supabase
      .from("workout_sessions")
      .select("id, workout_name, started_at")
      .eq("user_id", user.id)
      .eq("status", "in_progress")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_sessions")
      .select("id, workout_id, workout_name, started_at, finished_at, session_sets(count)")
      .eq("user_id", user.id)
      .eq("status", "finished")
      .order("started_at", { ascending: false })
      .limit(5),
    supabase
      .from("workout_sessions")
      .select("started_at, session_sets(reps, weight_kg)")
      .eq("user_id", user.id)
      .eq("status", "finished")
      .gte("started_at", week.startsAt.toISOString()),
    supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "finished"),
    supabase
      .from("body_weights")
      .select("weight_kg, measured_on")
      .eq("user_id", user.id)
      .order("measured_on", { ascending: false })
      .limit(2),
    supabase
      .from("cardio_sessions")
      .select("id, modality, performed_at, duration_minutes")
      .eq("user_id", user.id)
      .order("performed_at", { ascending: false })
      .limit(5),
    supabase
      .from("cardio_sessions")
      .select("performed_at")
      .eq("user_id", user.id)
      .gte("performed_at", week.startsAt.toISOString()),
    supabase.from("profiles").select("weekly_goal_days").eq("id", user.id).maybeSingle(),
    supabase
      .from("workout_sessions")
      .select("started_at")
      .eq("user_id", user.id)
      .eq("status", "finished")
      .gte("started_at", historyStart)
      .limit(2000),
    supabase.from("cardio_sessions").select("performed_at").eq("user_id", user.id).gte("performed_at", historyStart).limit(2000),
  ]);

  for (const result of [active, recent, weekSessions, total, weights, cardio, weekCardio, goalRow, pastSessions, pastCardio]) {
    if (result.error) throw new Error(`Erro ao carregar o dashboard: ${result.error.message}`);
  }

  const recentSessions = recent.data ?? [];

  // Sugestão: o treino seguinte ao último realizado, na ordem da lista
  let suggestedWorkoutId = workouts[0]?.id ?? null;
  const lastWorkoutId = recentSessions.find((session) => session.workout_id)?.workout_id;
  const lastIndex = workouts.findIndex((workout) => workout.id === lastWorkoutId);
  if (lastIndex !== -1) suggestedWorkoutId = workouts[(lastIndex + 1) % workouts.length].id;

  const trainedDays = new Set<string>();
  let volumeThisWeekKg = 0;
  for (const session of weekSessions.data ?? []) {
    trainedDays.add(dayKey(session.started_at));
    for (const set of session.session_sets ?? []) volumeThisWeekKg += set.reps * Number(set.weight_kg);
  }
  for (const item of weekCardio.data ?? []) trainedDays.add(dayKey(item.performed_at));

  const [latestWeight, previousWeight] = weights.data ?? [];

  // Dias ativos (treino ou cardio) por semana, para a meta e a sequência
  const activeDays = new Set<string>([
    ...(pastSessions.data ?? []).map((item) => dayKey(item.started_at)),
    ...(pastCardio.data ?? []).map((item) => dayKey(item.performed_at)),
    ...trainedDays,
  ]);
  const perWeek = new Map<string, number>();
  for (const day of activeDays) {
    const key = weekStartKey(day);
    perWeek.set(key, (perWeek.get(key) ?? 0) + 1);
  }

  const goalDays = goalRow.data?.weekly_goal_days ?? null;
  let goal: Dashboard["goal"] = null;
  if (goalDays !== null) {
    const doneThisWeek = perWeek.get(week.days[0]) ?? 0;
    const met = doneThisWeek >= goalDays;
    // Semanas anteriores seguidas batendo a meta; a atual conta se já bateu
    let streakWeeks = met ? 1 : 0;
    for (let index = 1; index <= STREAK_WEEKS; index += 1) {
      if ((perWeek.get(addDays(week.days[0], -7 * index)) ?? 0) < goalDays) break;
      streakWeeks += 1;
    }
    goal = { days: goalDays, doneThisWeek, met, streakWeeks };
  }

  const lastDay = [...activeDays].sort().at(-1);
  const daysSinceLastActivity = lastDay ? daysBetweenKeys(lastDay, week.todayKey) : null;

  const previousMonth = shiftMonth(monthKey(now), -1);
  const lastMonthReport =
    Number(week.todayKey.slice(8, 10)) <= 7 && [...activeDays].some((day) => day.startsWith(previousMonth))
      ? previousMonth
      : null;

  const activities: Activity[] = [
    ...recentSessions.map(
      (session): Activity => ({
        kind: "treino",
        id: session.id,
        title: session.workout_name,
        startedAt: session.started_at,
        finishedAt: session.finished_at,
        sets: (session.session_sets as unknown as { count: number }[])[0]?.count ?? 0,
      }),
    ),
    ...(cardio.data ?? []).map(
      (item): Activity => ({
        kind: "cardio",
        id: item.id,
        modality: item.modality,
        title: cardioLabel(item.modality),
        startedAt: item.performed_at,
        durationMinutes: Number(item.duration_minutes),
      }),
    ),
  ]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, 5);

  return {
    firstName: profile.name.split(" ")[0] || "atleta",
    now,
    workouts,
    suggestedWorkoutId,
    activeSession: active.data
      ? { id: active.data.id, workoutName: active.data.workout_name, startedAt: active.data.started_at }
      : null,
    week: { days: week.days, todayKey: week.todayKey, trainedDays: [...trainedDays] },
    stats: {
      sessionsThisWeek: weekSessions.data?.length ?? 0,
      volumeThisWeekKg: Math.round(volumeThisWeekKg),
      totalSessions: total.count ?? 0,
      lastSessionAt: recentSessions[0]?.started_at ?? null,
      bodyWeightKg: latestWeight ? Number(latestWeight.weight_kg) : null,
      bodyWeightDeltaKg:
        latestWeight && previousWeight
          ? Math.round((Number(latestWeight.weight_kg) - Number(previousWeight.weight_kg)) * 10) / 10
          : null,
    },
    activities,
    goal,
    daysSinceLastActivity,
    lastMonthReport,
  };
}
