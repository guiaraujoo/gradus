import "server-only";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { HISTORY_PAGE_SIZE, type Page } from "@/lib/data/history";
import { createClient } from "@/lib/supabase/server";

export type CardioSegment = {
  durationMinutes: number | null;
  speedKmh: number | null;
  inclinePercent: number | null;
  intensity: number | null;
};

export type Cardio = {
  id: string;
  modality: string;
  performedAt: string;
  durationMinutes: number;
  distanceKm: number | null;
  notes: string | null;
  segments: CardioSegment[];
};

type Row = {
  id: string;
  modality: string;
  performed_at: string;
  duration_minutes: number;
  distance_km: number | null;
  notes: string | null;
  cardio_intervals: {
    position: number;
    duration_minutes: number | null;
    speed_kmh: number | null;
    incline_percent: number | null;
    intensity: number | null;
  }[];
};

const COLUMNS =
  "id, modality, performed_at, duration_minutes, distance_km, notes, cardio_intervals(position, duration_minutes, speed_kmh, incline_percent, intensity)";

const num = (value: number | null) => (value === null ? null : Number(value));

function toCardio(row: Row): Cardio {
  return {
    id: row.id,
    modality: row.modality,
    performedAt: row.performed_at,
    durationMinutes: Number(row.duration_minutes),
    distanceKm: num(row.distance_km),
    notes: row.notes,
    segments: [...row.cardio_intervals]
      .sort((a, b) => a.position - b.position)
      .map((interval) => ({
        durationMinutes: num(interval.duration_minutes),
        speedKmh: num(interval.speed_kmh),
        inclinePercent: num(interval.incline_percent),
        intensity: interval.intensity,
      })),
  };
}

/**
 * Números derivados: velocidade média, ritmo e distância estimada pelas
 * velocidades (quando a distância não foi informada).
 */
export function cardioStats(cardio: Cardio) {
  const timed = cardio.segments.map((segment) => ({
    ...segment,
    minutes: segment.durationMinutes ?? (cardio.segments.length === 1 ? cardio.durationMinutes : null),
  }));
  const withSpeed = timed.filter((segment) => segment.speedKmh !== null && segment.minutes !== null);
  const estimatedKm =
    withSpeed.length > 0 && withSpeed.length === timed.length
      ? withSpeed.reduce((total, segment) => total + (segment.speedKmh! * segment.minutes!) / 60, 0)
      : null;
  const distance = cardio.distanceKm ?? estimatedKm;
  const avgSpeed = distance !== null && distance > 0 ? distance / (cardio.durationMinutes / 60) : null;
  const pace = distance !== null && distance > 0 ? cardio.durationMinutes / distance : null;
  const levels = cardio.segments.map((segment) => segment.intensity).filter((value): value is number => value !== null);
  return {
    distanceKm: distance,
    distanceEstimated: cardio.distanceKm === null && estimatedKm !== null,
    avgSpeedKmh: avgSpeed,
    paceMinPerKm: pace,
    maxLevel: levels.length > 0 ? Math.max(...levels) : null,
  };
}

export async function getCardioHistory(before: string | null): Promise<Page<Cardio>> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  let query = supabase
    .from("cardio_sessions")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("performed_at", { ascending: false })
    .limit(HISTORY_PAGE_SIZE + 1);
  if (before) query = query.lt("performed_at", before);

  const { data, error } = await query;
  if (error) throw new Error(`Erro ao carregar cardios: ${error.message}`);
  return {
    items: data.slice(0, HISTORY_PAGE_SIZE).map(toCardio),
    nextCursor: data.length > HISTORY_PAGE_SIZE ? data[HISTORY_PAGE_SIZE - 1].performed_at : null,
  };
}

/** Totais dos últimos 7 dias. */
export async function getCardioWeek() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("cardio_sessions")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .gte("performed_at", since);
  if (error) throw new Error(`Erro ao carregar cardios: ${error.message}`);
  const items = data.map(toCardio);
  return {
    count: items.length,
    minutes: items.reduce((total, item) => total + item.durationMinutes, 0),
    distanceKm: items.reduce((total, item) => total + (cardioStats(item).distanceKm ?? 0), 0),
  };
}

export async function getCardio(id: string): Promise<Cardio | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cardio_sessions")
    .select(COLUMNS)
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Erro ao carregar cardio: ${error.message}`);
  return data ? toCardio(data) : null;
}
