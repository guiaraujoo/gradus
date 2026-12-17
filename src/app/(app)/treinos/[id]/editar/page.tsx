import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getWorkout } from "@/lib/data/workouts";
import { updateWorkout } from "../../actions";
import { WorkoutForm } from "../../workout-form";

export const metadata: Metadata = { title: "Editar treino" };

export default function EditWorkoutPage({ params }: PageProps<"/treinos/[id]/editar">) {
  return (
    <>
      <Suspense fallback={<Card className="h-64 animate-pulse" />}>
        <EditWorkout params={params} />
      </Suspense>
    </>
  );
}

async function EditWorkout({ params }: { params: PageProps<"/treinos/[id]/editar">["params"] }) {
  const { id } = await params;
  const workout = await getWorkout(id);
  if (!workout) notFound();

  return (
    <>
      <BackLink href={`/treinos/${workout.id}`} label={workout.name} />
      <PageHeader eyebrow="Editar treino" title="Editar" />
      <WorkoutForm
        action={updateWorkout.bind(null, workout.id)}
        defaultValues={{ name: workout.name, description: workout.description }}
        submitLabel="Salvar alterações"
      />
    </>
  );
}
