"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import type { WeightFormState } from "./actions";

type Props = {
  action: (prev: WeightFormState, formData: FormData) => Promise<WeightFormState>;
  today: string;
  defaultValues?: { weightKg: string; measuredOn: string; notes: string };
  submitLabel: string;
};

/** Registro e edição de pesagem (F13). */
export function WeightForm({ action, today, defaultValues, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, {});
  const values = state.values ?? defaultValues;

  return (
    // A chave recria o formulário depois de salvar, com o peso limpo e a data mantida
    <form key={state.success?.at ?? "form"} action={formAction} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Peso (kg)"
          name="weightKg"
          inputMode="decimal"
          placeholder="72,4"
          autoComplete="off"
          defaultValue={values?.weightKg ?? ""}
          errors={state.fieldErrors?.weightKg}
          className="text-center font-display text-2xl"
          required
        />
        <FormField
          label="Data"
          name="measuredOn"
          type="date"
          max={today}
          defaultValue={values?.measuredOn ?? today}
          errors={state.fieldErrors?.measuredOn}
          required
        />
      </div>
      <FormField
        label="Observação (opcional)"
        name="notes"
        placeholder="Ex.: em jejum, depois do treino"
        maxLength={200}
        defaultValue={values?.notes ?? ""}
        errors={state.fieldErrors?.notes}
      />
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          {state.success.message}
        </p>
      ) : null}
      <SubmitButton pendingLabel="Salvando…">{submitLabel}</SubmitButton>
    </form>
  );
}
