import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Dumbbell, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getWorkouts, type WorkoutSummary } from "@/lib/data/workouts";
import { cn } from "@/lib/utils";
import { moveWorkout } from "./actions";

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
    <ol className="flex flex-col gap-3">
      {workouts.map((workout, index) => (
        <li key={workout.id}>
          <WorkoutCard
            workout={workout}
            isFirst={index === 0}
            isLast={index === workouts.length - 1}
          />
        </li>
      ))}
    </ol>
  );
}

function WorkoutCard({
  workout,
  isFirst,
  isLast,
}: {
  workout: WorkoutSummary;
  isFirst: boolean;
  isLast: boolean;
}) {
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

      <div className="flex flex-col justify-center border-l border-ink-line">
        <form action={moveWorkout.bind(null, workout.id, "up")}>
          <SubmitButton
            variant="ghost"
            size="icon"
            className="rounded-none rounded-tr-2xl"
            disabled={isFirst}
            aria-label={`Mover ${workout.name} para cima`}
          >
            <ChevronUp className="size-5" aria-hidden />
          </SubmitButton>
        </form>
        <form action={moveWorkout.bind(null, workout.id, "down")}>
          <SubmitButton
            variant="ghost"
            size="icon"
            className="rounded-none rounded-br-2xl"
            disabled={isLast}
            aria-label={`Mover ${workout.name} para baixo`}
          >
            <ChevronDown className="size-5" aria-hidden />
          </SubmitButton>
        </form>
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
