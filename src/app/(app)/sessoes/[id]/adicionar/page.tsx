import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/data/sessions";
import { getExerciseCatalog } from "@/lib/data/workouts";
import { addExercisesFromSession } from "../../../treinos/actions";
import { ExercisePicker } from "../../../treinos/[id]/adicionar/exercise-picker";

export const metadata: Metadata = { title: "Adicionar exercício" };

/** Adicionar exercícios sem sair do treino em andamento. */
export default function AddToSessionPage({ params }: PageProps<"/sessoes/[id]/adicionar">) {
  return (
    <Suspense fallback={<PickerSkeleton />}>
      <AddToSession params={params} />
    </Suspense>
  );
}

async function AddToSession({ params }: { params: PageProps<"/sessoes/[id]/adicionar">["params"] }) {
  const { id } = await params;
  const [session, catalog] = await Promise.all([getSession(id), getExerciseCatalog()]);
  if (!session) notFound();
  // Treino finalizado ou excluído: não há onde adicionar
  if (session.status !== "in_progress" || !session.workoutId) redirect(`/sessoes/${session.id}`);

  return (
    <>
      <BackLink href={`/sessoes/${session.id}`} label="o treino em andamento" />
      <PageHeader eyebrow={session.workoutName} title="Adicionar exercício">
        <p className="text-stone">Os exercícios entram no treino e já aparecem na sessão de hoje.</p>
      </PageHeader>
      <ExercisePicker
        action={addExercisesFromSession.bind(null, session.id)}
        exercises={catalog.exercises}
        muscleGroups={catalog.muscleGroups}
        alreadyInWorkout={session.exercises.filter((item) => item.inWorkout).map((item) => item.exerciseId)}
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
