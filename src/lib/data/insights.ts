import "server-only";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/*
 * Análises da aba Evolução: séries por grupo muscular e força estimada.
 * Quem chamar precisa estar dentro de <Suspense>.
 */

const DAY = 86_400_000;

export type MuscleVolume = {
  name: string;
  /** Séries nos últimos 7 dias. */
  sets: number;
  /** Média de séries por semana nas 4 semanas anteriores. */
  weeklyAverage: number;
};

/**
 * Séries por grupo muscular nos últimos 7 dias, comparadas à média semanal
 * das 4 semanas anteriores. Janela móvel: no meio da semana o número não
 * parece "baixo" só porque a semana ainda não acabou.
 */
export async function getMuscleVolume(): Promise<MuscleVolume[]> {
  const user = await getSessionUser();
  const supabase = await createClient();
  const now = Date.now();
  const weekStart = now - 7 * DAY;
  const since = now - 35 * DAY;

  const { data, error } = await supabase
    .from("session_sets")
    .select("reps, exercise:exercises(muscle_group:muscle_groups(name)), session:workout_sessions!inner(started_at, status)")
    .eq("user_id", user.id)
    .eq("session.status", "finished")
    .gte("session.started_at", new Date(since).toISOString())
    .gt("reps", 0)
    .limit(5000);
  if (error) throw new Error(`Erro ao carregar volume por grupo: ${error.message}`);

  const groups = new Map<string, { recent: number; before: number }>();
  for (const set of data) {
    const name = set.exercise?.muscle_group?.name ?? "Outros";
    const entry = groups.get(name) ?? { recent: 0, before: 0 };
    if (Date.parse(set.session.started_at) >= weekStart) entry.recent += 1;
    else entry.before += 1;
    groups.set(name, entry);
  }

  return [...groups.entries()]
    .map(([name, entry]) => ({ name, sets: entry.recent, weeklyAverage: Math.round((entry.before / 4) * 10) / 10 }))
    .sort((a, b) => b.sets - a.sets || b.weeklyAverage - a.weeklyAverage || a.name.localeCompare(b.name, "pt-BR"));
}

export type StrengthGain = {
  exerciseId: string;
  name: string;
  firstKg: number;
  latestKg: number;
  /** Variação em % do 1RM estimado. */
  percent: number;
  firstAt: string;
  latestAt: string;
};

/**
 * Força estimada (1RM, fórmula de Epley) de cada exercício nos últimos 90
 * dias: a primeira sessão do período contra a mais recente. Mostra a força
 * real, e não só a carga usada: mais repetições com o mesmo peso também
 * aumentam o 1RM.
 */
export async function getStrengthGains(): Promise<StrengthGain[]> {
  const user = await getSessionUser();
  const supabase = await createClient();

  const [stats, exercises] = await Promise.all([
    supabase
      .from("exercise_session_stats")
      .select("exercise_id, started_at, estimated_1rm_kg")
      .eq("user_id", user.id)
      .not("estimated_1rm_kg", "is", null)
      .gte("started_at", new Date(Date.now() - 90 * DAY).toISOString())
      .order("started_at")
      .limit(5000),
    supabase.from("exercise_history").select("exercise_id, exercise_name").eq("user_id", user.id),
  ]);
  if (stats.error) throw new Error(`Erro ao carregar força estimada: ${stats.error.message}`);
  if (exercises.error) throw new Error(`Erro ao carregar força estimada: ${exercises.error.message}`);

  const names = new Map(exercises.data.map((row) => [row.exercise_id, row.exercise_name]));
  const byExercise = new Map<string, { first: { at: string; kg: number }; latest: { at: string; kg: number }; count: number }>();
  for (const row of stats.data) {
    const point = { at: row.started_at, kg: Number(row.estimated_1rm_kg) };
    const entry = byExercise.get(row.exercise_id);
    if (!entry) byExercise.set(row.exercise_id, { first: point, latest: point, count: 1 });
    else {
      entry.latest = point;
      entry.count += 1;
    }
  }

  return [...byExercise.entries()]
    .filter(([, entry]) => entry.count >= 2 && entry.first.kg > 0)
    .map(([exerciseId, entry]) => ({
      exerciseId,
      name: names.get(exerciseId) ?? "Exercício",
      firstKg: entry.first.kg,
      latestKg: entry.latest.kg,
      percent: Math.round(((entry.latest.kg - entry.first.kg) / entry.first.kg) * 1000) / 10,
      firstAt: entry.first.at,
      latestAt: entry.latest.at,
    }))
    .sort((a, b) => b.percent - a.percent);
}

/** "em 5 dias", "em 3 semanas", "em 2 meses". */
export function spanLabel(from: string, to: string) {
  const days = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / DAY));
  if (days < 14) return `em ${days} ${days === 1 ? "dia" : "dias"}`;
  if (days < 60) return `em ${Math.round(days / 7)} semanas`;
  const months = Math.round(days / 30);
  return `em ${months} ${months === 1 ? "mês" : "meses"}`;
}
