/**
 * Modalidades de cardio (F12) e os campos que cada uma usa. Os campos do
 * formulário se adaptam à modalidade: esteira tem velocidade e inclinação,
 * bicicleta e elíptico têm nível, corrida e caminhada têm distância...
 */
export const CARDIO_MODALITIES = [
  { value: "esteira", label: "Esteira", distance: true, speed: true, incline: true, level: false },
  { value: "bicicleta", label: "Bicicleta", distance: true, speed: true, incline: false, level: true },
  { value: "eliptico", label: "Elíptico", distance: false, speed: false, incline: false, level: true },
  { value: "escada", label: "Escada", distance: false, speed: false, incline: false, level: true },
  { value: "remo", label: "Remo", distance: true, speed: false, incline: false, level: true },
  { value: "corrida", label: "Corrida", distance: true, speed: true, incline: false, level: false },
  { value: "caminhada", label: "Caminhada", distance: true, speed: true, incline: false, level: false },
  { value: "outro", label: "Outro", distance: true, speed: false, incline: false, level: true },
] as const;

export type CardioModality = (typeof CARDIO_MODALITIES)[number]["value"];
export type ModalityConfig = (typeof CARDIO_MODALITIES)[number];

export const MODALITY_VALUES = CARDIO_MODALITIES.map((item) => item.value) as [CardioModality, ...CardioModality[]];

export function modalityConfig(value: string): ModalityConfig {
  return CARDIO_MODALITIES.find((item) => item.value === value) ?? CARDIO_MODALITIES[CARDIO_MODALITIES.length - 1];
}

/** Nome para listas e atividades. "outro" aparece como "Cardio". */
export function cardioLabel(value: string) {
  return value === "outro" ? "Cardio" : modalityConfig(value).label;
}

/** Nível do aparelho ou, em "outro", esforço percebido. */
export function levelLabel(value: string) {
  return value === "outro" ? "Esforço (0–10)" : "Nível";
}

/** Ritmo de corrida/caminhada: 6,5 min/km → "6:30 /km". */
export function formatPace(minutesPerKm: number) {
  const total = Math.round(minutesPerKm * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} /km`;
}

/** 30 → "30 min"; 75 → "1h 15"; 12,5 → "12,5 min". */
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(minutes)} min`;
  const rounded = Math.round(minutes);
  return `${Math.floor(rounded / 60)}h ${String(rounded % 60).padStart(2, "0")}`;
}
