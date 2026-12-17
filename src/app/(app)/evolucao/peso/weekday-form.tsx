"use client";

import { useActionState, useRef } from "react";
import { Check } from "lucide-react";
import { Select } from "@/components/ui/select";
import { WEIGH_IN_DAYS } from "@/lib/dates";
import { setWeighInWeekday, type WeekdayState } from "./actions";


/** Dia de referência para pesar (opcional). Salva ao escolher. */
export function WeekdayForm({ weekday }: { weekday: number | null }) {
  const [state, formAction, pending] = useActionState<WeekdayState, FormData>(setWeighInWeekday, {});
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <label htmlFor="weekday" className="text-sm font-medium">
        Dia de referência para pesar
      </label>
      <Select
        key={weekday ?? "nenhum"}
        id="weekday"
        name="weekday"
        defaultValue={weekday === null ? "" : String(weekday)}
        onChange={() => formRef.current?.requestSubmit()}
      >
        <option value="">Sem dia fixo</option>
        {WEIGH_IN_DAYS.map((day, index) => (
          <option key={day} value={index}>
            {index === 0 || index === 6 ? "Todo" : "Toda"} {day}
          </option>
        ))}
      </Select>
      <p className="min-h-5 text-xs" aria-live="polite">
        {pending ? (
          <span className="text-stone">Salvando…</span>
        ) : state.error ? (
          <span className="text-danger">{state.error}</span>
        ) : state.savedAt ? (
          <span className="inline-flex items-center gap-1 text-acid">
            <Check className="size-3.5" aria-hidden /> Salvo
          </span>
        ) : (
          <span className="text-stone">É só um lembrete: você pode registrar em qualquer dia.</span>
        )}
      </p>
    </form>
  );
}
