import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Junta classes do Tailwind resolvendo conflitos (padrão do shadcn/ui). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Remove acentos e caixa, para buscas como "gluteo" acharem "Glúteos". */
export function normalizeText(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * UUID v4 gerado no aparelho. crypto.randomUUID só existe em HTTPS/localhost;
 * no celular acessando o servidor de desenvolvimento pelo IP da rede ele falta.
 */
export function randomId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const kgFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** 1425 → "1.425 kg"; 42.5 → "42,5 kg" */
export function formatKg(value: number) {
  return `${kgFormat.format(value)} kg`;
}

/** "1 série", "3 séries" */
export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Diferença com sinal: "+2,5 kg", "−5 kg", "0 kg". */
export function formatDelta(value: number, unit = "kg") {
  const rounded = Math.round(value * 100) / 100;
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return `${sign}${kgFormat.format(Math.abs(rounded))}${unit ? ` ${unit}` : ""}`;
}

/** Variação percentual: "+12%", "−3%". null quando a base é zero. */
export function formatPercent(from: number, to: number) {
  if (from === 0) return null;
  const percent = Math.round(((to - from) / from) * 100);
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent)}%`;
}
