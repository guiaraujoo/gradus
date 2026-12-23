"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { setWeeklyGoal } from "./actions";

const DAYS = [1, 2, 3, 4, 5, 6, 7];

/** Meta de dias de treino por semana. Salva ao tocar; tocar de novo tira a meta. */
export function WeeklyGoalPicker({ initial }: { initial: number | null }) {
  const [goal, setGoal] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function choose(value: number) {
    const next = goal === value ? null : value;
    const previous = goal;
    setGoal(next);
    setError(false);
    startTransition(async () => {
      const result = await setWeeklyGoal(next);
      if (!result.ok) {
        setGoal(previous);
        setError(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Dias de treino por semana" className="grid grid-cols-7 gap-1.5">
        {DAYS.map((value) => {
          const selected = goal === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${value} ${value === 1 ? "dia" : "dias"} por semana`}
              onClick={() => choose(value)}
              className={cn(
                "flex h-12 items-center justify-center rounded-xl font-display text-2xl ring-1 transition-colors",
                selected ? "bg-acid text-ink ring-acid" : "bg-ink-soft text-paper ring-ink-line hover:bg-ink-line/40",
              )}
            >
              {value}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-stone" aria-live="polite">
        {error
          ? "Não foi possível salvar. Tente de novo."
          : pending
            ? "Salvando…"
            : goal === null
              ? "Sem meta. Escolha quantos dias por semana você quer treinar (treino ou cardio)."
              : `Meta: ${goal} ${goal === 1 ? "dia" : "dias"} de treino por semana. Toque de novo para tirar.`}
      </p>
    </div>
  );
}
