/*
 * Datas no fuso do usuário. O servidor (Vercel) roda em UTC, então "hoje" e
 * "esta semana" precisam ser calculados no fuso de Brasília. Quando houver
 * preferência de fuso no perfil, basta trocar esta constante por ela.
 */
export const TIME_ZONE = "America/Sao_Paulo";

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "2026-12-17" no fuso local. */
export function dayKey(date: Date | string) {
  return dayKeyFormat.format(new Date(date));
}

/** Diferença em dias de calendário (fuso local) entre duas datas. */
function daysBetween(fromKey: string, toKey: string) {
  return Math.round((Date.parse(toKey) - Date.parse(fromKey)) / 86_400_000);
}

/**
 * Os 7 dias (segunda a domingo) da semana de `now`, no fuso local,
 * e o instante UTC em que a semana começou (meia-noite de segunda).
 */
export function currentWeek(now: Date) {
  const todayKey = dayKey(now);
  const today = new Date(`${todayKey}T12:00:00Z`);
  const weekday = (today.getUTCDay() + 6) % 7; // 0 = segunda
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setUTCDate(today.getUTCDate() - weekday + index);
    return day.toISOString().slice(0, 10);
  });
  // Brasília não tem horário de verão desde 2019: UTC-3 fixo
  const startsAt = new Date(`${days[0]}T00:00:00-03:00`);
  return { days, todayKey, startsAt };
}

const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

/** "hoje", "ontem", "há 3 dias" ou "12 de dez." */
export function relativeDay(date: Date | string, now: Date) {
  const diff = daysBetween(dayKey(date), dayKey(now));
  if (diff <= 0) return "hoje";
  if (diff === 1) return "ontem";
  if (diff < 7) return `há ${diff} dias`;
  return shortDate.format(new Date(date));
}

/** "7 de dez." */
export function formatShortDate(date: Date | string) {
  return shortDate.format(new Date(date));
}

export function formatTime(date: Date | string) {
  return time.format(new Date(date));
}

/** Duração entre dois instantes: "52 min" ou "1h 05". */
export function formatDuration(start: string, end: string) {
  const minutes = Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}`;
}

const monthFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, month: "long", year: "numeric" });
const weekdayShort = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, weekday: "short" });
const longDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "2026-12", para agrupar por mês no fuso local. */
export function monthKey(date: Date | string) {
  return dayKey(date).slice(0, 7);
}

/** "Dezembro de 2026" */
export function monthLabel(date: Date | string) {
  const label = monthFormat.format(new Date(date));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Dia do mês e dia da semana abreviado: { day: "17", weekday: "qui" } */
export function dayParts(date: Date | string) {
  return {
    day: String(Number(dayKey(date).slice(8, 10))),
    weekday: weekdayShort.format(new Date(date)).replace(".", ""),
  };
}

const mediumDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, day: "numeric", month: "long", year: "numeric" });

/** "17 de dezembro de 2026" */
export function formatDate(date: Date | string) {
  return mediumDate.format(new Date(date));
}

/** "quinta-feira, 17 de dezembro de 2026" */
export function formatLongDate(date: Date | string) {
  return longDate.format(new Date(date));
}

const WEEKDAY_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"];
const WEEKDAY_NAMES = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
export { WEEKDAY_LETTERS, WEEKDAY_NAMES };

/** Dia de pesagem do perfil: 0 = domingo ... 6 = sábado, como no banco. */
export const WEIGH_IN_DAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Dias de pesagem na ordem da semana, de segunda a domingo (como no banco: 0 = domingo). */
export const WEIGH_IN_ORDER = [1, 2, 3, 4, 5, 6, 0];

const WEIGH_IN_SHORT = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const listFormat = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

/** [1, 4] → "segunda e quinta"; [] → null. */
export function weighInLabel(days: number[]) {
  if (days.length === 0) return null;
  if (days.length === 7) return "todos os dias";
  const ordered = WEIGH_IN_ORDER.filter((day) => days.includes(day));
  return listFormat.format(ordered.map((day) => WEIGH_IN_SHORT[day]));
}

const localInputFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Valor para <input type="datetime-local"> no fuso local: "2026-12-17T18:30". */
export function toLocalInput(date: Date | string) {
  const parts = Object.fromEntries(localInputFormat.formatToParts(new Date(date)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Converte o valor de um datetime-local (horário de Brasília, UTC-3) em instante. */
export function fromLocalInput(value: string) {
  return new Date(`${value}:00-03:00`);
}

/** Segunda-feira da semana de um dia ("2026-12-17" → "2026-12-14"). */
export function weekStartKey(key: string) {
  const day = new Date(`${key}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** Soma dias a uma data "2026-12-17". */
export function addDays(key: string, days: number) {
  const day = new Date(`${key}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** Dias de calendário entre duas datas "2026-12-17". */
export function daysBetweenKeys(fromKey: string, toKey: string) {
  return daysBetween(fromKey, toKey);
}

/** Início do mês "2026-12" no fuso de Brasília (UTC-3 fixo). */
export function monthStart(month: string) {
  return new Date(`${month}-01T00:00:00-03:00`);
}

/** "2026-12" → "2027-01"; com -1, o mês anterior. */
export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, value - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}
