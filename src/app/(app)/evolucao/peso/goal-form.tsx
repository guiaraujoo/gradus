"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { setWeightGoal, type GoalState } from "./actions";

/** Define, troca ou remove a meta de peso e o prazo (opcional). */
export function GoalForm({ goalKg, goalDate, today }: { goalKg: number | null; goalDate: string | null; today: string }) {
  const [state, formAction] = useActionState<GoalState, FormData>(setWeightGoal, {});
  const current = goalKg === null ? "" : String(goalKg).replace(".", ",");
  const invalid = state.error ? true : undefined;

  return (
    // A chave recria os campos com os valores salvos depois de cada envio
    <form key={state.savedAt ?? "meta"} action={formAction} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="savedDate" value={goalDate ?? ""} />
      <div className="grid grid-cols-2 gap-2">
        <FormField
          label="Meta (kg)"
          name="goalKg"
          inputMode="decimal"
          placeholder="70,5"
          autoComplete="off"
          defaultValue={state.values?.goalKg ?? current}
          aria-invalid={invalid}
          aria-describedby={state.error ? "goal-error" : undefined}
        />
        <FormField
          label="Até quando?"
          name="goalDate"
          type="date"
          min={goalDate && goalDate < today ? goalDate : today}
          defaultValue={state.values?.goalDate ?? goalDate ?? ""}
          aria-invalid={invalid}
          aria-describedby={state.error ? "goal-error" : "goalDate-hint"}
        />
      </div>
      <p id="goalDate-hint" className="-mt-1 text-xs text-stone">
        O prazo é opcional.
      </p>
      <SubmitButton variant={goalKg === null ? "primary" : "secondary"} pendingLabel="Salvando…" className="w-full">
        {goalKg === null ? "Definir meta" : "Salvar meta"}
      </SubmitButton>
      {state.error ? (
        <p id="goal-error" role="alert" className="text-sm text-danger">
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
