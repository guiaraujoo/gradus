import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { createWorkout } from "../actions";
import { WorkoutForm } from "../workout-form";

export const metadata: Metadata = { title: "Novo treino" };

export default function NewWorkoutPage() {
  return (
    <>
      <BackLink href="/treinos" label="Treinos" />
      <PageHeader eyebrow="Montar treino" title="Novo treino">
        <p className="text-stone">Dê um nome ao treino. Depois você adiciona os exercícios.</p>
      </PageHeader>
      <WorkoutForm action={createWorkout} submitLabel="Criar treino" />
    </>
  );
}
