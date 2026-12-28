"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { WeighInDaysPicker } from "@/components/weigh-in-days";
import { weighInLabel } from "@/lib/dates";
import { setWeighInWeekdays } from "./actions";

/** Dias de referência para pesar (opcional, quantos quiser). Salva ao tocar. */
export function WeekdayForm({ weekdays }: { weekdays: number[] }) {
  const [days, setDays] = useState(weekdays);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  function change(next: number[]) {
    const previous = days;
    setDays(next);
    setStatus("idle");
    startTransition(async () => {
      const result = await setWeighInWeekdays(next);
      if (result.ok) setStatus("saved");
      else {
        setDays(previous);
        setStatus("error");
      }
    });
  }

  const label = weighInLabel(days);
  return (
    <div className="flex flex-col gap-2">
      <p id="dias-pesagem" className="text-sm font-medium">
        Dias de pesagem
      </p>
      <WeighInDaysPicker value={days} onChange={change} describedBy="dias-pesagem-dica" />
      <p id="dias-pesagem-dica" className="min-h-5 text-xs" aria-live="polite">
        {pending ? (
          <span className="text-stone">Salvando…</span>
        ) : status === "error" ? (
          <span className="text-danger">Não foi possível salvar os dias.</span>
        ) : status === "saved" ? (
          <span className="inline-flex items-center gap-1 text-acid">
            <Check className="size-3.5" aria-hidden /> Salvo{label ? `: ${label}` : ""}
          </span>
        ) : (
          <span className="text-stone">
            {label ? `Pesagem: ${label}. ` : "Toque nos dias em que você quer se pesar. "}É só um lembrete: você pode registrar
            em qualquer dia.
          </span>
        )}
      </p>
    </div>
  );
}
