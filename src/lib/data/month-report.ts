import "server-only";
import { getSessionUser } from "@/lib/auth";
import { addDays, dayKey, monthStart, shiftMonth, weekStartKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/*
 * Resumo de um mês (retrospectiva): treinos, volume, recordes, o exercício
 * que mais evoluiu e o peso no início e no fim. Quem chamar precisa estar
 * dentro de <Suspense>.
 */

export type MonthRecord = { exerciseId: string; name: string; weightKg: number; previousBestKg: number };

export type MonthReport = {
  month: string;
  sessions: number;
  activeDays: number;
  /** Semanas (segunda a domingo) do mês com pelo menos um dia ativo. */
  activeWeeks: number;
  totalMinutes: number;
  sets: number;
  volumeKg: number;
  cardio: { count: number; minutes: number };
  previous: { sessions: number; volumeKg: number };
  records: MonthRecord[];
  /** Exercício com a maior alta do 1RM estimado contra o melhor antes do mês. */
  topExercise: { exerciseId: string; name: string; fromKg: number; toKg: number; percent: number } | null;
  bodyWeight: { firstKg: number; lastKg: number; firstOn: string; lastOn: string } | null;
  /** Treino mais feito no mês. */
  favoriteWorkout: { name: string; count: number } | null;
  /** Meta semanal atual e quantas semanas inteiras (e já encerradas) do mês a bateram. */
  goal: { days: number; weeksMet: number; weeks: number } | null;
};

export function isMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export async function getMonthReport(month: string): Promise<MonthReport> {
  const user = await getSessionUser();
  const supabase = await createClient();
  const start = monthStart(month).toISOString();
  const end = monthStart(shiftMonth(month, 1)).toISOString();
  const previousStart = monthStart(shiftMonth(month, -1)).toISOString();

  const [sessions, previous, cardio, weights, profile] = await Promise.all([
    supabase
      .from("workout_sessions")
      .select("id, workout_name, started_at, finished_at, session_sets(exercise_id, reps, weight_kg)")
      .eq("user_id", user.id)
      .eq("status", "finished")
      .gte("started_at", start)
      .lt("started_at", end)
      .limit(500),
    supabase
      .from("workout_sessions")
      .select("id, session_sets(reps, weight_kg)")
      .eq("user_id", user.id)
      .eq("status", "finished")
      .gte("started_at", previousStart)
      .lt("started_at", start)
      .limit(500),
    supabase
      .from("cardio_sessions")
      .select("performed_at, duration_minutes")
      .eq("user_id", user.id)
      .gte("performed_at", start)
      .lt("performed_at", end)
      .limit(500),
    supabase
      .from("body_weights")
      .select("weight_kg, measured_on")
      .eq("user_id", user.id)
      .gte("measured_on", `${month}-01`)
      .lt("measured_on", `${shiftMonth(month, 1)}-01`)
      .order("measured_on"),
    supabase.from("profiles").select("weekly_goal_days").eq("id", user.id).maybeSingle(),
  ]);
  for (const result of [sessions, previous, cardio, weights, profile]) {
    if (result.error) throw new Error(`Erro ao carregar o resumo do mês: ${result.error.message}`);
  }
  const sessionRows = sessions.data ?? [];
  const previousRows = previous.data ?? [];
  const cardioRows = cardio.data ?? [];
  const weightRows = weights.data ?? [];

  const volumeOf = (sets: { reps: number; weight_kg: number }[]) =>
    sets.reduce((total, set) => total + set.reps * Number(set.weight_kg), 0);

  const days = new Set<string>();
  let totalMinutes = 0;
  let sets = 0;
  let volumeKg = 0;
  const workoutCount = new Map<string, number>();
  const exerciseIds = new Set<string>();
  for (const session of sessionRows) {
    days.add(dayKey(session.started_at));
    if (session.finished_at) totalMinutes += Math.round((Date.parse(session.finished_at) - Date.parse(session.started_at)) / 60_000);
    sets += session.session_sets.length;
    volumeKg += volumeOf(session.session_sets);
    workoutCount.set(session.workout_name, (workoutCount.get(session.workout_name) ?? 0) + 1);
    for (const set of session.session_sets) exerciseIds.add(set.exercise_id);
  }
  let cardioMinutes = 0;
  for (const item of cardioRows) {
    days.add(dayKey(item.performed_at));
    cardioMinutes += Number(item.duration_minutes);
  }

  // Recordes e evolução: o mês contra tudo o que veio antes dele
  let records: MonthRecord[] = [];
  let topExercise: MonthReport["topExercise"] = null;
  if (exerciseIds.size > 0) {
    const [stats, names] = await Promise.all([
      supabase
        .from("exercise_session_stats")
        .select("exercise_id, started_at, top_weight_kg, estimated_1rm_kg")
        .eq("user_id", user.id)
        .in("exercise_id", [...exerciseIds])
        .lt("started_at", end)
        .limit(5000),
      supabase.from("exercises").select("id, name").in("id", [...exerciseIds]),
    ]);
    if (stats.error) throw new Error(`Erro ao carregar o resumo do mês: ${stats.error.message}`);
    if (names.error) throw new Error(`Erro ao carregar o resumo do mês: ${names.error.message}`);
    const nameOf = new Map(names.data.map((row) => [row.id, row.name]));

    const best = new Map<string, { before: number | null; inMonth: number; before1rm: number | null; inMonth1rm: number | null }>();
    for (const row of stats.data) {
      const entry = best.get(row.exercise_id) ?? { before: null, inMonth: 0, before1rm: null, inMonth1rm: null };
      const weight = Number(row.top_weight_kg);
      const oneRm = row.estimated_1rm_kg === null ? null : Number(row.estimated_1rm_kg);
      if (row.started_at < start) {
        entry.before = Math.max(entry.before ?? 0, weight);
        if (oneRm !== null) entry.before1rm = Math.max(entry.before1rm ?? 0, oneRm);
      } else {
        entry.inMonth = Math.max(entry.inMonth, weight);
        if (oneRm !== null) entry.inMonth1rm = Math.max(entry.inMonth1rm ?? 0, oneRm);
      }
      best.set(row.exercise_id, entry);
    }

    for (const [exerciseId, entry] of best) {
      const name = nameOf.get(exerciseId) ?? "Exercício";
      if (entry.before !== null && entry.inMonth > entry.before && entry.inMonth > 0) {
        records.push({ exerciseId, name, weightKg: entry.inMonth, previousBestKg: entry.before });
      }
      if (entry.before1rm && entry.inMonth1rm && entry.inMonth1rm > entry.before1rm) {
        const percent = Math.round(((entry.inMonth1rm - entry.before1rm) / entry.before1rm) * 1000) / 10;
        if (!topExercise || percent > topExercise.percent) {
          topExercise = { exerciseId, name, fromKg: entry.before1rm, toKg: entry.inMonth1rm, percent };
        }
      }
    }
    records = records.sort((a, b) => b.weightKg - b.previousBestKg - (a.weightKg - a.previousBestKg));
  }

  const firstWeight = weightRows[0];
  const lastWeight = weightRows.at(-1);
  const favorite = [...workoutCount.entries()].sort((a, b) => b[1] - a[1])[0];

  // Semanas que começam no mês; a meta conta os dias ativos de cada uma
  const weeks = new Map<string, number>();
  for (const day of days) {
    const key = weekStartKey(day);
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
  }
  const goalDays = profile.data?.weekly_goal_days ?? null;
  // Só semanas inteiras dentro do mês e que já terminaram
  const today = dayKey(new Date());
  const mondays: string[] = [];
  for (let key = `${month}-01`; key.startsWith(month); key = addDays(key, 1)) {
    const sunday = addDays(key, 6);
    if (weekStartKey(key) === key && sunday.startsWith(month) && sunday < today) mondays.push(key);
  }

  return {
    month,
    sessions: sessionRows.length,
    activeDays: days.size,
    activeWeeks: weeks.size,
    totalMinutes,
    sets,
    volumeKg: Math.round(volumeKg),
    cardio: { count: cardioRows.length, minutes: Math.round(cardioMinutes) },
    previous: {
      sessions: previousRows.length,
      volumeKg: Math.round(previousRows.reduce((total, session) => total + volumeOf(session.session_sets), 0)),
    },
    records,
    topExercise,
    bodyWeight:
      firstWeight && lastWeight
        ? {
            firstKg: Number(firstWeight.weight_kg),
            lastKg: Number(lastWeight.weight_kg),
            firstOn: firstWeight.measured_on,
            lastOn: lastWeight.measured_on,
          }
        : null,
    favoriteWorkout: favorite ? { name: favorite[0], count: favorite[1] } : null,
    goal:
      goalDays !== null && mondays.length > 0
        ? { days: goalDays, weeks: mondays.length, weeksMet: mondays.filter((monday) => (weeks.get(monday) ?? 0) >= goalDays).length }
        : null,
  };
}
