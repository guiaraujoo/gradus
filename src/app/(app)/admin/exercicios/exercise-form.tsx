"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { ImageField, submissionKey } from "@/components/image-field";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EXERCISE_CATEGORIES } from "@/lib/catalog";
import type { AdminExercise, AdminMachine } from "@/lib/data/catalog-admin";
import type { MuscleGroup } from "@/lib/data/workouts";
import type { AdminFormState } from "../actions";

type Props = {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  muscleGroups: MuscleGroup[];
  machines: AdminMachine[];
  defaultValues?: AdminExercise;
  submitLabel: string;
};

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-sm text-danger">{errors[0]}</p> : null;
}

export function ExerciseForm({ action, muscleGroups, machines, defaultValues, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const values = state.values;
  // Depois de um envio, o React limpa o formulário. Para os <select> voltarem
  // com o valor enviado, eles são recriados (key) com esse valor como padrão.
  const selectKey = values ? JSON.stringify(values) : "inicial";

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Nome do exercício"
        name="name"
        placeholder="Ex.: Supino reto com barra"
        defaultValue={values?.name ?? defaultValues?.name}
        maxLength={80}
        errors={errors.name}
        required
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor="muscleGroupId">Grupo muscular</Label>
        <Select
          id="muscleGroupId"
          name="muscleGroupId"
          key={`grupo-${selectKey}`}
          defaultValue={values?.muscleGroupId ?? defaultValues?.muscleGroupId ?? ""}
          aria-invalid={errors.muscleGroupId ? true : undefined}
          required
        >
          <option value="" disabled>
            Escolha…
          </option>
          {muscleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </Select>
        <FieldError errors={errors.muscleGroupId} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="category">Categoria</Label>
        <Select
          id="category"
          name="category"
          key={`categoria-${selectKey}`}
          defaultValue={values?.category ?? defaultValues?.category ?? "livre"}
          aria-invalid={errors.category ? true : undefined}
        >
          {EXERCISE_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>
              {category.label}
            </option>
          ))}
        </Select>
        <FieldError errors={errors.category} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="machineId">
          Máquina / equipamento <span className="text-stone">(opcional)</span>
        </Label>
        <Select id="machineId" name="machineId" key={`maquina-${selectKey}`} defaultValue={values?.machineId ?? defaultValues?.machineId ?? ""}>
          <option value="">Nenhum</option>
          {machines.map((machine) => (
            <option key={machine.id} value={machine.id}>
              {machine.name}
            </option>
          ))}
        </Select>
        <FieldError errors={errors.machineId} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">
          Descrição <span className="text-stone">(opcional)</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          placeholder="Dicas de execução, ajustes do equipamento…"
          defaultValue={values?.description ?? defaultValues?.description ?? ""}
          maxLength={500}
          aria-invalid={errors.description ? true : undefined}
        />
        <FieldError errors={errors.description} />
      </div>

      <ImageField
        key={submissionKey(state)}
        kind="exercise"
        currentPath={defaultValues?.imagePath}
        errors={errors.image}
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
