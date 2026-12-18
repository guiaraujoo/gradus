import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Check, Pencil } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDuration, formatLongDate, formatTime } from "@/lib/dates";
import { getSession } from "@/lib/data/sessions";
import { cn, formatKg } from "@/lib/utils";
import { SessionLogger } from "./session-logger";

export const metadata: Metadata = { title: "Sessão de treino" };

export default function SessionPage({ params, searchParams }: PageProps<"/sessoes/[id]">) {
  return (
    <Suspense fallback={<Card className="h-80 animate-pulse" />}>
      <SessionDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SessionDetail({
  params,
  searchParams,
}: Pick<PageProps<"/sessoes/[id]">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const session = await getSession(id);
  if (!session) notFound();

  const inProgress = session.status === "in_progress";
  const sets = session.exercises.flatMap((exercise) => exercise.sets);
  const volume = sets.reduce((total, set) => total + set.reps * set.weightKg, 0);

  return (
    <>
      {inProgress ? <BackLink href="/inicio" label="Início" /> : <BackLink href="/historico" label="Histórico" />}
      {query.aviso === "exercicio" && inProgress ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          Exercício adicionado ao treino.
        </p>
      ) : null}
      {query.aviso === "salvo" && !inProgress ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          Treino atualizado.
        </p>
      ) : null}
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
              <dd className="font-display text-2xl leading-none break-words">{stat.value}</dd>
            </Card>
          ))}
        </dl>
      ) : null}

      {!inProgress && session.notes ? (
        <Card className="flex flex-col gap-1">
          <h2 className="text-[11px] font-medium uppercase tracking-wider text-stone">Observação</h2>
          <p className="whitespace-pre-line break-words">{session.notes}</p>
        </Card>
      ) : null}

      {/* A chave recria o componente quando a data muda (o "treino anterior" depende
          dela) ou quando entra um exercício novo no treino. As séries ainda não
          enviadas ficam guardadas no aparelho e voltam ao recriar. */}
      <SessionLogger
        key={`${session.startedAt}:${session.exercises.map((item) => item.exerciseId).join(",")}`}
        sessionId={session.id}
        inProgress={inProgress}
        exercises={session.exercises}
        addExerciseHref={inProgress && session.workoutId ? `/sessoes/${session.id}/adicionar` : undefined}
      />

      {!inProgress ? (
        <Link href={`/sessoes/${session.id}/editar`} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
          <Pencil className="size-4" aria-hidden />
          Corrigir data ou excluir treino
        </Link>
      ) : null}
    </>
  );
}
