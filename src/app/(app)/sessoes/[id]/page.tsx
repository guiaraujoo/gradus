import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ComingSoon } from "@/components/coming-soon";
import { ConfirmAction } from "@/components/confirm-action";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { formatDuration, formatTime, relativeDay } from "@/lib/dates";
import { getSession } from "@/lib/data/sessions";
import { discardSession, finishSession } from "../actions";

export const metadata: Metadata = { title: "Sessão de treino" };

export default function SessionPage({ params }: PageProps<"/sessoes/[id]">) {
  return (
    <>
      <BackLink href="/inicio" label="Início" />
      <Suspense fallback={<Card className="h-80 animate-pulse" />}>
        <SessionDetail params={params} />
      </Suspense>
    </>
  );
}

async function SessionDetail({ params }: { params: PageProps<"/sessoes/[id]">["params"] }) {
  const { id } = await params;
  const session = await getSession(id);
  if (!session) notFound();

  const inProgress = session.status === "in_progress";
  const now = new Date();

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">
          {inProgress ? "Treino em andamento" : "Treino finalizado"}
        </p>
        <h1 className="break-words font-display text-5xl uppercase leading-[0.9]">{session.workoutName}</h1>
        <p className="text-stone">
          {inProgress
            ? `Começou às ${formatTime(session.startedAt)}`
            : `${relativeDay(session.startedAt, now)} · ${formatDuration(session.startedAt, session.finishedAt ?? session.startedAt)}`}
        </p>
      </header>

      <section className="flex flex-col gap-3" aria-labelledby="plano-titulo">
        <h2 id="plano-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Exercícios do treino
        </h2>
        {session.plannedExercises.length === 0 ? (
          <Card className="text-center text-stone">Este treino não tem exercícios cadastrados.</Card>
        ) : (
          <ol className="flex flex-col gap-2">
            {session.plannedExercises.map((exercise, index) => (
              <li key={exercise.id}>
                <Card className="flex items-center gap-3 p-4">
                  <span className="font-display text-2xl leading-none text-acid" aria-hidden>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{exercise.name}</span>
                    <span className="block text-sm text-stone">{exercise.muscleGroup}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">
                    {exercise.targetSets ?? "–"} × {exercise.targetReps ?? "–"}
                  </span>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>

      <ComingSoon
        feature="F04"
        description="O registro de séries, repetições e cargas desta sessão chega na próxima etapa."
      />

      {inProgress ? (
        <div className="flex flex-col gap-3">
          <form action={finishSession.bind(null, session.id)}>
            <SubmitButton className="w-full" pendingLabel="Finalizando…">
              Finalizar treino
            </SubmitButton>
          </form>
          <ConfirmAction
            action={discardSession.bind(null, session.id)}
            label="Descartar sessão"
            confirmLabel="Sim, descartar"
            confirmMessage="Descartar esta sessão? Ela não vai aparecer no histórico."
          />
        </div>
      ) : null}
    </>
  );
}
