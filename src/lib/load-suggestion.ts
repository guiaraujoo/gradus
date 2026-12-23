/*
 * Sugestão da próxima carga (sobrecarga progressiva, "dupla progressão").
 *
 * Com a meta do treino numa faixa de repetições (ex.: 3 × 8-12):
 * - fez todas as séries na carga máxima chegando ao topo da faixa → subir;
 * - sobraram 3+ repetições em todas essas séries (esforço) → subir;
 * - bateu o topo, mas todas as séries foram no limite (0 sobrando) → manter
 *   e confirmar antes de subir;
 * - não chegou ao topo → manter e buscar mais repetições.
 *
 * Sem meta de repetições, só sugere subir quando o esforço mostra folga.
 */

export type SuggestionSet = { reps: number; weightKg: number; repsInReserve: number | null };

export type LoadSuggestion = {
  kind: "up" | "keep";
  /** Carga sugerida para hoje. */
  weightKg: number;
  /** Carga máxima da última vez. */
  fromWeightKg: number;
  reason: string;
};

/** "8-12", "8 a 12", "8–12" → {8, 12}; "10" → {10, 10}; "até a falha" → null. */
export function parseRepRange(text: string | null): { min: number; max: number } | null {
  const numbers = text?.match(/\d+/g)?.map(Number).filter((value) => value > 0 && value <= 100);
  if (!numbers || numbers.length === 0) return null;
  const [first, second] = numbers;
  if (second === undefined) return { min: first, max: first };
  return { min: Math.min(first, second), max: Math.max(first, second) };
}

/** Quanto subir: passos que existem na academia (anilhas e halteres). */
export function loadIncrement(weightKg: number) {
  if (weightKg >= 30) return 2.5;
  if (weightKg >= 10) return 2;
  return 1;
}

export function suggestLoad({
  previousSets,
  targetSets,
  targetReps,
}: {
  previousSets: SuggestionSet[];
  targetSets: number | null;
  targetReps: string | null;
}): LoadSuggestion | null {
  const working = previousSets.filter((set) => set.weightKg > 0 && set.reps > 0);
  if (working.length === 0) return null;

  const top = Math.max(...working.map((set) => set.weightKg));
  const atTop = working.filter((set) => set.weightKg === top);
  const rated = atTop.flatMap((set) => (set.repsInReserve === null ? [] : [set.repsInReserve]));
  const allAtLimit = rated.length === atTop.length && rated.every((value) => value === 0);
  const easy = rated.length === atTop.length && rated.every((value) => value >= 3);
  const enoughSets = targetSets === null || atTop.length >= targetSets;
  const up = Math.round((top + loadIncrement(top)) * 100) / 100;

  const range = parseRepRange(targetReps);
  if (!range) {
    if (easy) return { kind: "up", weightKg: up, fromWeightKg: top, reason: "Sobraram 3 ou mais repetições em todas as séries." };
    return null;
  }

  const hitTop = enoughSets && atTop.every((set) => set.reps >= range.max);
  const belowMin = atTop.some((set) => set.reps < range.min);

  if (hitTop && !allAtLimit) {
    return { kind: "up", weightKg: up, fromWeightKg: top, reason: `Você fez ${range.max} repetições em todas as séries.` };
  }
  if (hitTop) {
    return {
      kind: "keep",
      weightKg: top,
      fromWeightKg: top,
      reason: "Bateu a meta, mas no limite. Repita a carga e, se sobrar repetição, suba.",
    };
  }
  if (easy && enoughSets && !belowMin) {
    return { kind: "up", weightKg: up, fromWeightKg: top, reason: "Sobraram 3 ou mais repetições em todas as séries." };
  }
  return {
    kind: "keep",
    weightKg: top,
    fromWeightKg: top,
    reason: `Busque chegar a ${range.max} repetições em ${enoughSets ? "todas as séries" : `${targetSets} séries`} antes de subir.`,
  };
}
