"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { ImageField, submissionKey } from "@/components/image-field";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AdminMachine } from "@/lib/data/catalog-admin";
import type { AdminFormState } from "../actions";

type Props = {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  defaultValues?: AdminMachine;
  submitLabel: string;
};

export function MachineForm({ action, defaultValues, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Nome da máquina"
        name="name"
        placeholder="Ex.: Leg press 45°"
        defaultValue={state.values?.name ?? defaultValues?.name}
        maxLength={80}
        errors={state.fieldErrors?.name}
        required
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">
          Descrição <span className="text-stone">(opcional)</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          defaultValue={state.values?.description ?? defaultValues?.description ?? ""}
          maxLength={300}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        {state.fieldErrors?.description ? (
          <p className="text-sm text-danger">{state.fieldErrors.description[0]}</p>
        ) : null}
      </div>
      <ImageField
        key={submissionKey(state)}
        kind="machine"
        currentPath={defaultValues?.imagePath}
        errors={state.fieldErrors?.image}
      />
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <SubmitButton pendingLabel="Salvando…">{submitLabel}</SubmitButton>
    </form>
  );
}
