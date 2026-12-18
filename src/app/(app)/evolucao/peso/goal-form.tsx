"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { setWeightGoal, type GoalState } from "./actions";

/** Define, troca ou remove a meta de peso. */
export function GoalForm({ goalKg }: { goalKg: number | null }) {
  const [state, formAction] = useActionState<GoalState, FormData>(setWeightGoal, {});
  const current = goalKg === null ? "" : String(goalKg).replace(".", ",");

  return (
    // A chave recria o campo com o valor salvo depois de cada envio
    <form key={state.savedAt ?? "meta"} action={formAction} className="flex flex-col gap-3" noValidate>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormField
            label="Meta (kg)"
            name="goalKg"
            inputMode="decimal"
            placeholder="70,5"
            autoComplete="off"
            defaultValue={state.values?.goalKg ?? current}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "goalKg-error" : undefined}
          />
        </div>
        <SubmitButton variant={goalKg === null ? "primary" : "secondary"} pendingLabel="Salvando…" className="shrink-0">
          {goalKg === null ? "Definir" : "Salvar"}
        </SubmitButton>
      </div>
      {state.error ? (
        <p id="goalKg-error" role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.savedAt ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          {goalKg === null ? "Meta removida." : "Meta salva."}
        </p>
      ) : null}
      {goalKg !== null ? (
        <SubmitButton name="intent" value="remove" variant="ghost" size="sm" pendingLabel="Removendo…" className="self-start text-stone">
          Remover meta
        </SubmitButton>
      ) : null}
    </form>
  );
}
