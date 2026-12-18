import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Dumbbell, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { DragHandle, SortableList } from "@/components/sortable-list";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getWorkouts, type WorkoutSummary } from "@/lib/data/workouts";
import { cn } from "@/lib/utils";
import { reorderWorkouts } from "./actions";

export const metadata: Metadata = { title: "Treinos" };

export default function WorkoutsPage() {
  return (
    <>
      <PageHeader eyebrow="Seus treinos" title="Treinos">
        <p className="text-stone">Monte e organize suas fichas de treino.</p>
      </PageHeader>

      <Link href="/treinos/novo" className={cn(buttonVariants(), "w-full")}>
        <Plus className="size-5" aria-hidden />
        Novo treino
      </Link>

      <Suspense fallback={<WorkoutListSkeleton />}>
        <WorkoutList />
      </Suspense>
    </>
  );
}

async function WorkoutList() {
  const workouts = await getWorkouts();

  if (workouts.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <Dumbbell className="size-10 text-acid" aria-hidden />
        <p className="font-display text-2xl uppercase">Nenhum treino ainda</p>
        <p className="text-stone">Crie seu primeiro treino, como &quot;Treino A&quot; ou &quot;Pernas&quot;.</p>
      </Card>
    );
  }

  return (
    <SortableList
      onReorder={reorderWorkouts}
      labels={Object.fromEntries(workouts.map((workout) => [workout.id, workout.name]))}
      items={workouts.map((workout) => ({ id: workout.id, node: <WorkoutCard workout={workout} /> }))}
    />
  );
}

function WorkoutCard({ workout }: { workout: WorkoutSummary }) {
  return (
    <Card className="flex items-stretch gap-2 p-0">
      <Link
        href={`/treinos/${workout.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-l-2xl p-4 hover:bg-ink-line/40"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="line-clamp-2 break-words font-display text-2xl uppercase leading-none">{workout.name}</p>
          <p className="text-sm text-stone">
            {workout.exerciseCount === 0
              ? "Sem exercícios"
              : `${workout.exerciseCount} ${workout.exerciseCount === 1 ? "exercício" : "exercícios"}`}
          </p>
          {workout.muscleGroups.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Grupos musculares">
              {workout.muscleGroups.map((group) => (
                <li
                  key={group}
                  className="rounded-full bg-violet/20 px-2.5 py-0.5 text-xs font-medium text-violet-soft"
                >
                  {group}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
      </Link>

      <div className="flex items-center border-l border-ink-line px-1">
        <DragHandle />
      </div>
    </Card>
  );
}

function WorkoutListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {[0, 1, 2].map((key) => (
        <Card key={key} className="h-24 animate-pulse" />
      ))}
    </div>
  );
}
