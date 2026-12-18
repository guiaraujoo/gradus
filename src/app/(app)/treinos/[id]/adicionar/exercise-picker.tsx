"use client";

import { useActionState, useDeferredValue, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { CatalogImage } from "@/components/catalog-image";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { CatalogExercise, MuscleGroup } from "@/lib/data/workouts";
import { cn, normalizeText as normalize } from "@/lib/utils";
import type { FormState } from "../../actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  exercises: CatalogExercise[];
  muscleGroups: MuscleGroup[];
  alreadyInWorkout: string[];
};


export function ExercisePicker({ action, exercises, muscleGroups, alreadyInWorkout }: Props) {
  const [state, formAction] = useActionState(action, {});
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const deferredQuery = useDeferredValue(query);
  const inWorkout = useMemo(() => new Set(alreadyInWorkout), [alreadyInWorkout]);

  const visible = useMemo(() => {
    const terms = normalize(deferredQuery).split(/\s+/).filter(Boolean);
    return exercises.filter((exercise) => {
      if (groupId !== null && exercise.muscleGroupId !== groupId) return false;
      if (terms.length === 0) return true;
      const haystack = normalize(
        [exercise.name, exercise.muscleGroup, exercise.machine].filter(Boolean).join(" "),
      );
      return terms.every((term) => haystack.includes(term));
    });
  }, [exercises, deferredQuery, groupId]);

  // Só mostra grupos que têm exercícios
  const groupsWithExercises = useMemo(() => {
    const ids = new Set(exercises.map((exercise) => exercise.muscleGroupId));
    return muscleGroups.filter((group) => ids.has(group.id));
  }, [exercises, muscleGroups]);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {selected.map((id) => (
        <input key={id} type="hidden" name="exerciseIds" value={id} />
      ))}

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-stone" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar exercício ou máquina"
          aria-label="Buscar exercício"
          className="pl-12"
          enterKeyHint="search"
          onKeyDown={(event) => {
            // Enter na busca não deve enviar o formulário
            if (event.key === "Enter") event.preventDefault();
          }}
        />
      </div>

      {/* Faixa de grupos rolando de ponta a ponta: as bordas esmaecem (só na margem)
          para indicar que há mais grupos, e o py evita cortar o contorno dos botões. */}
      <div
        className="-mx-5 -my-1 snap-x overflow-x-auto scroll-px-5 px-5 py-1 [mask-image:linear-gradient(to_right,transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)] [scrollbar-width:none]"
        role="group"
        aria-label="Filtrar por grupo muscular"
      >
        <div className="flex w-max gap-2">
          <FilterChip active={groupId === null} onClick={() => setGroupId(null)}>
            Todos
          </FilterChip>
          {groupsWithExercises.map((group) => (
            <FilterChip
              key={group.id}
              active={groupId === group.id}
              onClick={() => setGroupId(groupId === group.id ? null : group.id)}
            >
              {group.name}
            </FilterChip>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-stone">Nenhum exercício encontrado.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((exercise) => {
            const added = inWorkout.has(exercise.id);
            const checked = selected.includes(exercise.id);
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  onClick={() => toggle(exercise.id)}
                  disabled={added}
                  aria-pressed={checked}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl bg-ink-soft p-3 text-left ring-1 transition-colors",
                    checked ? "ring-2 ring-acid" : "ring-ink-line hover:bg-ink-line/40",
                    added && "opacity-50",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md ring-1",
                      checked ? "bg-acid text-ink ring-acid" : "ring-stone",
                    )}
                    aria-hidden
                  >
                    {checked ? <Check className="size-4" strokeWidth={3} /> : null}
                  </span>
                  <CatalogImage path={exercise.imagePath} className="size-14 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{exercise.name}</span>
                    <span className="block text-sm text-stone">
                      {added
                        ? "Já está no treino"
                        : [exercise.muscleGroup, exercise.machine].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Barra fixa acima do menu inferior */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 -mx-5 flex flex-col gap-2 bg-gradient-to-t from-ink via-ink to-transparent px-5 pb-2 pt-6">
        {state.error ? (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        ) : null}
        <SubmitButton
          variant={selected.length === 0 ? "secondary" : "primary"}
          disabled={selected.length === 0}
          pendingLabel="Adicionando…"
          className="w-full disabled:opacity-100 disabled:text-stone"
        >
          {selected.length === 0
            ? "Selecione os exercícios"
            : `Adicionar ${selected.length} ${selected.length === 1 ? "exercício" : "exercícios"}`}
        </SubmitButton>
      </div>
    </form>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 snap-start whitespace-nowrap rounded-full px-4 text-sm font-medium ring-1 transition-colors",
        active ? "bg-paper text-ink ring-paper" : "text-paper ring-ink-line hover:bg-ink-soft",
      )}
    >
      {children}
    </button>
  );
}
