"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { CatalogImage } from "@/components/catalog-image";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { categoryLabel } from "@/lib/catalog";
import type { AdminExercise } from "@/lib/data/catalog-admin";
import type { MuscleGroup } from "@/lib/data/workouts";
import { normalizeText } from "@/lib/utils";

type Props = { exercises: AdminExercise[]; muscleGroups: MuscleGroup[] };

export function AdminExerciseList({ exercises, muscleGroups }: Props) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const visible = useMemo(() => {
    const terms = normalizeText(deferredQuery).split(/\s+/).filter(Boolean);
    return exercises.filter((exercise) => {
      if (exercise.archived !== showArchived) return false;
      if (groupId && String(exercise.muscleGroupId) !== groupId) return false;
      const haystack = normalizeText([exercise.name, exercise.muscleGroup, exercise.machine].filter(Boolean).join(" "));
      return terms.every((term) => haystack.includes(term));
    });
  }, [exercises, deferredQuery, groupId, showArchived]);

  const archivedCount = exercises.filter((exercise) => exercise.archived).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-stone" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar exercício ou máquina"
          aria-label="Buscar exercício"
          className="pl-12"
        />
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Select value={groupId} onChange={(event) => setGroupId(event.target.value)} aria-label="Filtrar por grupo muscular">
          <option value="">Todos os grupos</option>
          {muscleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </Select>
        <label className="flex h-12 items-center gap-2 rounded-xl px-3 text-sm ring-1 ring-ink-line">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="size-4 accent-[#b9f451]"
          />
          Arquivados ({archivedCount})
        </label>
      </div>

      <p className="text-sm text-stone" aria-live="polite">
        {visible.length} {visible.length === 1 ? "exercício" : "exercícios"}
      </p>

      <ul className="flex flex-col gap-2">
        {visible.map((exercise) => (
          <li key={exercise.id}>
            <Link
              href={`/admin/exercicios/${exercise.id}`}
              className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
            >
              <CatalogImage path={exercise.imagePath ?? exercise.machineImagePath} className="size-14 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-tight">{exercise.name}</span>
                <span className="block text-sm text-stone">
                  {[exercise.muscleGroup, categoryLabel(exercise.category), exercise.machine].filter(Boolean).join(" · ")}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
