"use client";

import { WEEKDAY_LETTERS, WEEKDAY_NAMES, WEIGH_IN_ORDER } from "@/lib/dates";
import { cn } from "@/lib/utils";

/**
 * Escolha dos dias de pesagem: um botão por dia (segunda a domingo), quantos
 * quiser. Os valores seguem o banco: 0 = domingo ... 6 = sábado.
 */
export function WeighInDaysPicker({
  value,
  onChange,
  disabled,
  describedBy,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
  describedBy?: string;
}) {
  return (
    <div role="group" aria-label="Dias de pesagem" aria-describedby={describedBy} className="grid grid-cols-7 gap-1.5">
      {WEIGH_IN_ORDER.map((day, index) => {
        const selected = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={selected}
            aria-label={WEEKDAY_NAMES[index]}
            disabled={disabled}
            onClick={() => onChange(selected ? value.filter((item) => item !== day) : [...value, day].sort())}
            className={cn(
              "flex h-12 items-center justify-center rounded-xl text-sm font-semibold ring-1 transition-colors disabled:opacity-60",
              selected ? "bg-acid text-ink ring-acid" : "bg-ink-soft text-stone ring-ink-line hover:text-paper",
            )}
          >
            {WEEKDAY_LETTERS[index]}
          </button>
        );
      })}
    </div>
  );
}
