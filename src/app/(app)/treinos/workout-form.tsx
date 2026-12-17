"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "./actions";

type WorkoutFormProps = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaultValues?: { name: string; description: string | null };
  submitLabel: string;
};

export function WorkoutForm({ action, defaultValues, submitLabel }: WorkoutFormProps) {
  const [state, formAction] = useActionState(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Nome do treino"
        name="name"
        placeholder="Ex.: Treino A — Peito e tríceps"
        defaultValue={state.values?.name ?? defaultValues?.name}
        maxLength={80}
        errors={state.fieldErrors?.name}
        autoFocus={!defaultValues}
        required
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">
          Descrição <span className="text-stone">(opcional)</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          placeholder="Ex.: Segunda e quinta. Foco em força."
          defaultValue={state.values?.description ?? defaultValues?.description ?? ""}
          maxLength={300}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        {state.fieldErrors?.description ? (
          <p className="text-sm text-danger">{state.fieldErrors.description[0]}</p>
        ) : null}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <SubmitButton pendingLabel="Salvando…">{submitLabel}</SubmitButton>
    </form>
  );
}
