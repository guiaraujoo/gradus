import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, X } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { SubmitButton } from "@/components/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getWorkout, type WorkoutExerciseItem } from "@/lib/data/workouts";
import { cn } from "@/lib/utils";
import { deleteWorkout, moveWorkoutExercise, removeWorkoutExercise } from "../actions";
import { ExerciseTargetsForm } from "./exercise-targets-form";

export const metadata: Metadata = { title: "Treino" };

export default function WorkoutPage({ params }: PageProps<"/treinos/[id]">) {
  return (
    <>
      <BackLink href="/treinos" label="Treinos" />
      <Suspense fallback={<WorkoutSkeleton />}>
        <WorkoutDetail params={params} />
      </Suspense>
    </>
  );
}

async function WorkoutDetail({ params }: { params: PageProps<"/treinos/[id]">["params"] }) {
  const { id } = await params;
  const workout = await getWorkout(id);
  if (!workout) notFound();

  const { exercises } = workout;

  return (
    <>
      <header className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">Treino</p>
        <div className="flex items-start justify-between gap-3">
          <h1 className="min-w-0 break-words font-display text-5xl uppercase leading-[0.9]">
            {workout.name}
          </h1>
          <Link
            href={`/treinos/${workout.id}/editar`}
            className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "shrink-0")}
            aria-label="Editar nome e descrição"
          >
            <Pencil className="size-5" aria-hidden />
          </Link>
        </div>
        {workout.description ? <p className="text-stone">{workout.description}</p> : null}
      </header>

      <section className="flex flex-col gap-3" aria-labelledby="exercicios-titulo">
        <div className="flex items-baseline justify-between">
          <h2 id="exercicios-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
            Exercícios
          </h2>
          <span className="text-sm text-stone">{exercises.length}</span>
        </div>

        {exercises.length === 0 ? (
          <Card className="py-8 text-center text-stone">
            Nenhum exercício ainda. Adicione os exercícios deste treino.
          </Card>
        ) : (
          <ol className="flex flex-col gap-3">
            {exercises.map((item, index) => (
              <li key={item.id}>
                <ExerciseRow
                  workoutId={workout.id}
                  item={item}
                  number={index + 1}
                  isFirst={index === 0}
                  isLast={index === exercises.length - 1}
                />
              </li>
            ))}
          </ol>
        )}

        <Link
          href={`/treinos/${workout.id}/adicionar`}
          className={cn(buttonVariants({ variant: exercises.length === 0 ? "primary" : "secondary" }), "w-full")}
        >
          <Plus className="size-5" aria-hidden />
          Adicionar exercícios
        </Link>
      </section>

      <section className="mt-4 border-t border-ink-line pt-6">
        <ConfirmAction
          action={deleteWorkout.bind(null, workout.id)}
          label="Excluir treino"
          confirmMessage={`Excluir "${workout.name}"? Os treinos que você já registrou continuam no histórico.`}
        />
      </section>
    </>
  );
}

function ExerciseRow({
  workoutId,
  item,
  number,
  isFirst,
  isLast,
}: {
  workoutId: string;
  item: WorkoutExerciseItem;
  number: number;
  isFirst: boolean;
  isLast: boolean;
}) {
  const { exercise } = item;
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <span className="font-display text-3xl leading-none text-acid" aria-hidden>
          {String(number).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{exercise.name}</p>
          <p className="text-sm text-stone">
            {[exercise.muscleGroup, exercise.machine].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="-mr-2 -mt-2 flex items-center">
          <form action={moveWorkoutExercise.bind(null, workoutId, item.id, "up")}>
            <SubmitButton variant="ghost" size="icon" disabled={isFirst} aria-label={`Mover ${exercise.name} para cima`}>
              <ChevronUp className="size-5" aria-hidden />
            </SubmitButton>
          </form>
          <form action={moveWorkoutExercise.bind(null, workoutId, item.id, "down")}>
            <SubmitButton variant="ghost" size="icon" disabled={isLast} aria-label={`Mover ${exercise.name} para baixo`}>
              <ChevronDown className="size-5" aria-hidden />
            </SubmitButton>
          </form>
          <form action={removeWorkoutExercise.bind(null, item.id)}>
            <SubmitButton
              variant="ghost"
              size="icon"
              className="text-stone hover:text-danger"
              aria-label={`Remover ${exercise.name} do treino`}
            >
              <X className="size-5" aria-hidden />
            </SubmitButton>
          </form>
        </div>
      </div>

      <ExerciseTargetsForm
        workoutExerciseId={item.id}
        exerciseName={exercise.name}
        targetSets={item.targetSets}
        targetReps={item.targetReps}
      />
    </Card>
  );
}

function WorkoutSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="h-12 w-2/3 animate-pulse rounded-xl bg-ink-soft" />
      {[0, 1, 2].map((key) => (
        <Card key={key} className="h-32 animate-pulse" />
      ))}
    </div>
  );
}
