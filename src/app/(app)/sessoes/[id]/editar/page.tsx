import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/data/sessions";
import { dayKey, toLocalInput } from "@/lib/dates";
import { deleteSession, updateSession } from "../../actions";
import { SessionForm } from "./session-form";

export const metadata: Metadata = { title: "Corrigir treino" };

export default function EditSessionPage({ params }: PageProps<"/sessoes/[id]/editar">) {
  return (
    <Suspense fallback={<Card className="h-96 animate-pulse" />}>
      <EditContent params={params} />
    </Suspense>
  );
}

async function EditContent({ params }: { params: PageProps<"/sessoes/[id]/editar">["params"] }) {
  const { id } = await params;
  const [session] = await Promise.all([getSession(id), connection()]);
  if (!session) notFound();
  // Em andamento, o horário ainda está correndo: corrige-se depois de finalizar
  if (session.status !== "finished" || !session.finishedAt) redirect(`/sessoes/${session.id}`);

  const start = toLocalInput(session.startedAt);
  const minutes = Math.max(1, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000));
  const setCount = session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);

  return (
    <>
      <BackLink href={`/sessoes/${session.id}`} label={session.workoutName} />
      <PageHeader eyebrow={session.workoutName} title="Corrigir treino">
        <p className="text-stone">Para mudar cargas e repetições, edite as séries direto no treino.</p>
      </PageHeader>
      <Card>
        <SessionForm
          action={updateSession.bind(null, session.id)}
          today={dayKey(new Date())}
          defaultValues={{
            date: start.slice(0, 10),
            time: start.slice(11, 16),
            duration: String(minutes),
            notes: session.notes ?? "",
          }}
        />
      </Card>
      <ConfirmAction
        action={deleteSession.bind(null, session.id)}
        label="Excluir treino do histórico"
        confirmMessage={`Excluir este treino e ${setCount === 0 ? "o registro dele" : setCount === 1 ? "a série registrada" : `as ${setCount} séries registradas`}? Ele some do histórico e dos gráficos de evolução.`}
      />
    </>
  );
}
