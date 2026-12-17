"use client";

import { useActionState, useRef } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { updateWorkoutExerciseTargets, type FormState } from "../actions";

type Props = {
  workoutExerciseId: string;
  exerciseName: string;
  targetSets: number | null;
  targetReps: string | null;
};

/**
 * Séries e repetições planejadas. Salva sozinho ao sair do campo,
 * para o usuário não precisar procurar um botão "Salvar" no celular.
 */
export function ExerciseTargetsForm({ workoutExerciseId, exerciseName, targetSets, targetReps }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    updateWorkoutExerciseTargets.bind(null, workoutExerciseId),
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const lastSaved = useRef({ targetSets: String(targetSets ?? ""), targetReps: targetReps ?? "" });

  function saveIfChanged() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const current = {
      targetSets: String(data.get("targetSets") ?? "").trim(),
      targetReps: String(data.get("targetReps") ?? "").trim(),
    };
    if (current.targetSets === lastSaved.current.targetSets && current.targetReps === lastSaved.current.targetReps) {
      return;
    }
    lastSaved.current = current;
    form.requestSubmit();
  }

  const setsId = `sets-${workoutExerciseId}`;
  const repsId = `reps-${workoutExerciseId}`;
  const error = state.error ?? state.fieldErrors?.targetSets?.[0] ?? state.fieldErrors?.targetReps?.[0];

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={setsId} className="text-xs uppercase tracking-wider text-stone">
            Séries
          </label>
          <Input
            id={setsId}
            name="targetSets"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            placeholder="3"
            defaultValue={state.values?.targetSets ?? targetSets ?? ""}
            onBlur={saveIfChanged}
            aria-label={`Séries de ${exerciseName}`}
            aria-invalid={state.fieldErrors?.targetSets ? true : undefined}
            className="h-11 text-center font-semibold"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={repsId} className="text-xs uppercase tracking-wider text-stone">
            Repetições
          </label>
          <Input
            id={repsId}
            name="targetReps"
            inputMode="text"
            maxLength={20}
            placeholder="8-12"
            defaultValue={state.values?.targetReps ?? targetReps ?? ""}
            onBlur={saveIfChanged}
            aria-label={`Repetições de ${exerciseName}`}
            aria-invalid={state.fieldErrors?.targetReps ? true : undefined}
            className="h-11 text-center font-semibold"
          />
        </div>
      </div>
      <p className="min-h-5 text-xs" aria-live="polite">
        {pending ? (
          <span className="text-stone">Salvando…</span>
        ) : error ? (
          <span className="text-danger">{error}</span>
        ) : state.savedAt ? (
          <span className="inline-flex items-center gap-1 text-acid">
            <Check className="size-3.5" aria-hidden /> Salvo
          </span>
        ) : null}
      </p>
    </form>
  );
}
