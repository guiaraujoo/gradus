import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { formatDuration, formatTime, relativeDay } from "@/lib/dates";
import { getSession } from "@/lib/data/sessions";
import { SessionLogger } from "./session-logger";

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

      <SessionLogger sessionId={session.id} inProgress={inProgress} exercises={session.exercises} />
    </>
  );
}
