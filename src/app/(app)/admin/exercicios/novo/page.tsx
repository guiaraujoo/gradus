import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getAdminMachines, getMuscleGroups } from "@/lib/data/catalog-admin";
import { createExercise } from "../../actions";
import { ExerciseForm } from "../exercise-form";

export const metadata: Metadata = { title: "Novo exercício" };

export default function NewExercisePage() {
  return (
    <>
      <BackLink href="/admin/exercicios" label="Exercícios" />
      <PageHeader eyebrow="Catálogo" title="Novo exercício" />
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <NewExerciseForm />
      </Suspense>
    </>
  );
}

async function NewExerciseForm() {
  const [muscleGroups, machines] = await Promise.all([getMuscleGroups(), getAdminMachines()]);
  return (
    <ExerciseForm
      action={createExercise}
      muscleGroups={muscleGroups}
      machines={machines}
      submitLabel="Cadastrar exercício"
    />
  );
}
