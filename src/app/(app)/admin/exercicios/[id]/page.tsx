import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { getAdminExercise, getAdminMachines, getMuscleGroups } from "@/lib/data/catalog-admin";
import { deleteExercise, restoreExercise, updateExercise } from "../../actions";
import { ExerciseForm } from "../exercise-form";

export const metadata: Metadata = { title: "Editar exercício" };

export default function EditExercisePage({ params }: PageProps<"/admin/exercicios/[id]">) {
  return (
    <>
      <BackLink href="/admin/exercicios" label="Exercícios" />
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <EditExercise params={params} />
      </Suspense>
    </>
  );
}

async function EditExercise({ params }: { params: PageProps<"/admin/exercicios/[id]">["params"] }) {
  const { id } = await params;
  const [exercise, muscleGroups, machines] = await Promise.all([
    getAdminExercise(id),
    getMuscleGroups(),
    getAdminMachines(),
  ]);
  if (!exercise) notFound();

  return (
    <>
      <PageHeader eyebrow="Editar exercício" title={exercise.name} />

      {exercise.archived ? (
        <Card className="flex flex-col gap-3 ring-violet/60">
          <p className="text-sm">
            Este exercício está <strong>arquivado</strong>: não aparece para os usuários montarem treinos,
            mas continua no histórico de quem já o usou.
          </p>
          <form action={restoreExercise.bind(null, exercise.id)}>
            <SubmitButton variant="secondary" size="sm" pendingLabel="Reativando…">
              Reativar no catálogo
            </SubmitButton>
          </form>
        </Card>
      ) : null}

      <ExerciseForm
        action={updateExercise.bind(null, exercise.id)}
        muscleGroups={muscleGroups}
        machines={machines}
        defaultValues={exercise}
        submitLabel="Salvar alterações"
      />

      {!exercise.archived ? (
        <section className="mt-4 border-t border-ink-line pt-6">
          <ConfirmAction
            action={deleteExercise.bind(null, exercise.id)}
            label="Excluir exercício"
            confirmMessage={`Excluir "${exercise.name}" do catálogo? Se ele já foi usado em treinos, será arquivado para preservar o histórico dos usuários.`}
          />
        </section>
      ) : null}
    </>
  );
}
