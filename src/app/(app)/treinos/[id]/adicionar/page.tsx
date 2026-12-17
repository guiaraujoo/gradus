import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getExerciseCatalog, getWorkout } from "@/lib/data/workouts";
import { addExercisesToWorkout } from "../../actions";
import { ExercisePicker } from "./exercise-picker";

export const metadata: Metadata = { title: "Adicionar exercícios" };

export default function AddExercisesPage({ params }: PageProps<"/treinos/[id]/adicionar">) {
  return (
    <Suspense fallback={<PickerSkeleton />}>
      <AddExercises params={params} />
    </Suspense>
  );
}

async function AddExercises({ params }: { params: PageProps<"/treinos/[id]/adicionar">["params"] }) {
  const { id } = await params;
  const [workout, catalog] = await Promise.all([getWorkout(id), getExerciseCatalog()]);
  if (!workout) notFound();

  return (
    <>
      <BackLink href={`/treinos/${workout.id}`} label={workout.name} />
      <PageHeader eyebrow={workout.name} title="Exercícios">
        <p className="text-stone">Toque para selecionar e adicione todos de uma vez.</p>
      </PageHeader>
      <ExercisePicker
        action={addExercisesToWorkout.bind(null, workout.id)}
        exercises={catalog.exercises}
        muscleGroups={catalog.muscleGroups}
        alreadyInWorkout={workout.exercises.map((item) => item.exercise.id)}
      />
    </>
  );
}

function PickerSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="h-12 animate-pulse rounded-xl bg-ink-soft" />
      {[0, 1, 2, 3, 4].map((key) => (
        <Card key={key} className="h-16 animate-pulse" />
      ))}
    </div>
  );
}
