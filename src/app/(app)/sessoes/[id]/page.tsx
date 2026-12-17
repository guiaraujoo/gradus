import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { formatDuration, formatLongDate, formatTime } from "@/lib/dates";
import { getSession } from "@/lib/data/sessions";
import { formatKg } from "@/lib/utils";
import { SessionLogger } from "./session-logger";

export const metadata: Metadata = { title: "Sessão de treino" };

export default function SessionPage({ params }: PageProps<"/sessoes/[id]">) {
  return (
    <Suspense fallback={<Card className="h-80 animate-pulse" />}>
      <SessionDetail params={params} />
    </Suspense>
  );
}

async function SessionDetail({ params }: { params: PageProps<"/sessoes/[id]">["params"] }) {
  const { id } = await params;
  const session = await getSession(id);
  if (!session) notFound();

  const inProgress = session.status === "in_progress";
  const sets = session.exercises.flatMap((exercise) => exercise.sets);
  const volume = sets.reduce((total, set) => total + set.reps * set.weightKg, 0);

  return (
    <>
      {inProgress ? <BackLink href="/inicio" label="Início" /> : <BackLink href="/historico" label="Histórico" />}
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">
          {inProgress ? "Treino em andamento" : "Treino finalizado"}
        </p>
        <h1 className="break-words font-display text-5xl uppercase leading-[0.9]">{session.workoutName}</h1>
        <p className="text-stone first-letter:uppercase">
          {inProgress
            ? `Começou às ${formatTime(session.startedAt)}`
            : `${formatLongDate(session.startedAt)} · ${formatTime(session.startedAt)}`}
        </p>
      </header>

      {!inProgress ? (
        <dl className="grid grid-cols-3 gap-2">
          {[
            { label: "Duração", value: formatDuration(session.startedAt, session.finishedAt ?? session.startedAt) },
            { label: "Séries", value: String(sets.length) },
            { label: "Volume", value: formatKg(volume) },
          ].map((stat) => (
            <Card key={stat.label} className="flex flex-col gap-1 p-3">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{stat.label}</dt>
              <dd className="truncate font-display text-2xl leading-none">{stat.value}</dd>
            </Card>
          ))}
        </dl>
      ) : null}

      <SessionLogger sessionId={session.id} inProgress={inProgress} exercises={session.exercises} />
    </>
  );
}
