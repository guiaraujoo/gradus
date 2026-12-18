"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SessionFormState } from "../../actions";

type Props = {
  action: (prev: SessionFormState, formData: FormData) => Promise<SessionFormState>;
  today: string;
  defaultValues: { date: string; time: string; duration: string; notes: string };
};

/** Data, horário, duração e observação de um treino finalizado (F10). */
export function SessionForm({ action, today, defaultValues }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? defaultValues;
  const notesError = state.fieldErrors?.notes?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <FormField
          label="Data"
          name="date"
          type="date"
          max={today}
          defaultValue={values.date}
          errors={state.fieldErrors?.date}
          required
        />
        <FormField
          label="Início"
          name="time"
          type="time"
          defaultValue={values.time}
          errors={state.fieldErrors?.time}
          className="w-36"
          required
        />
      </div>
      <FormField
        label="Duração (min)"
        name="duration"
        inputMode="numeric"
        defaultValue={values.duration}
        errors={state.fieldErrors?.duration}
        required
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="notes">
          Observação <span className="text-stone">(opcional)</span>
        </Label>
        <Textarea
          id="notes"
          name="notes"
          maxLength={300}
          placeholder="Ex.: treino corrido, academia cheia"
          defaultValue={values.notes}
          aria-invalid={notesError ? true : undefined}
          aria-describedby={notesError ? "notes-error" : undefined}
        />
        {notesError ? (
          <p id="notes-error" className="text-sm text-danger">
            {notesError}
          </p>
        ) : null}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Salvando…" : "Salvar alterações"}
      </Button>
    </form>
  );
}
