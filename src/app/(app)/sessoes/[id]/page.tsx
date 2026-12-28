import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Check, Pencil, Trophy } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDuration, formatLongDate, formatTime } from "@/lib/dates";
import { getSession, getSessionAchievements, type SessionAchievements, type SessionDetail as Session } from "@/lib/data/sessions";
import { Sparkle } from "@/components/logo";
import { TrendBadge, trendOf } from "../../evolucao/trend-badge";
import { cn, formatKg, formatPercent, plural } from "@/lib/utils";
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
  const concluded = !inProgress && query.concluido === "1";
  const achievements = concluded ? await getSessionAchievements(session) : null;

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

      {achievements ? <Conclusion session={session} achievements={achievements} volume={volume} setCount={sets.length} /> : null}

      {!inProgress && !achievements ? (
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
          dela) ou quando um exercício entra no treino ou sai do treino de hoje. As séries ainda não
          enviadas ficam guardadas no aparelho e voltam ao recriar. */}
      <SessionLogger
        key={`${session.startedAt}:${session.exercises.map((item) => item.exerciseId).join(",")}`}
        skipped={session.skipped}
        sessionId={session.id}
        inProgress={inProgress}
        startedAt={session.startedAt}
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

/**
 * Tela de conclusão: aparece logo depois de finalizar o treino, com o resumo,
 * a comparação com a vez anterior do mesmo treino e os recordes batidos.
 */
function Conclusion({
  session,
  achievements,
  volume,
  setCount,
}: {
  session: Session;
  achievements: SessionAchievements;
  volume: number;
  setCount: number;
}) {
  const { records, firstTimes, previousWorkout } = achievements;
  const duration = formatDuration(session.startedAt, session.finishedAt ?? session.startedAt);
  const volumeChange = previousWorkout ? formatPercent(previousWorkout.volumeKg, volume) : null;

  return (
    <section aria-labelledby="conclusao-titulo" className="flex flex-col gap-3">
      <div className="relative flex flex-col gap-1 overflow-hidden rounded-3xl bg-acid p-5 text-ink">
        <Sparkle className="absolute top-5 right-5 size-7 text-night" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em]">{session.workoutName}</p>
        <h2 id="conclusao-titulo" className="font-display text-5xl uppercase leading-[0.9]">
          Treino
          <br />
          concluído!
        </h2>
        <p className="mt-2 text-sm font-medium">
          {records.length > 0
            ? `Você bateu ${plural(records.length, "recorde", "recordes")} hoje. Evolução de verdade.`
            : "Mais um treino na conta. Constância é o que faz evoluir."}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <Card className="flex flex-col gap-1 p-3">
          <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">Duração</dt>
          <dd className="font-display text-2xl leading-none break-words">{duration}</dd>
        </Card>
        <Card className="flex flex-col gap-1 p-3">
          <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">Séries</dt>
          <dd className="font-display text-2xl leading-none">{setCount}</dd>
          {previousWorkout ? (
            <dd className="text-[11px] text-stone">antes: {previousWorkout.setCount}</dd>
          ) : null}
        </Card>
        <Card className="flex flex-col gap-1 p-3">
          <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">Volume</dt>
          <dd className="font-display text-2xl leading-none break-words">{formatKg(volume)}</dd>
          {volumeChange ? (
            <dd>
              <TrendBadge trend={trendOf(volume - (previousWorkout?.volumeKg ?? 0))} className="px-1.5 text-[11px]">
                {volumeChange}
              </TrendBadge>
            </dd>
          ) : null}
        </Card>
      </dl>
      {previousWorkout ? (
        <p className="-mt-1 text-xs text-stone">
          Comparado com a última vez que você fez este treino, em {formatLongDate(previousWorkout.startedAt)}.
        </p>
      ) : null}

      {records.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 font-display text-2xl uppercase">
            <Trophy className="size-5 text-acid" aria-hidden />
            Novos recordes
          </h3>
          <ul className="flex flex-col gap-2">
            {records.map((record) => (
              <li key={record.exerciseId} className="flex items-center gap-3 rounded-xl bg-ink px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{record.name}</span>
                  <span className="block text-xs text-stone">recorde anterior: {formatKg(record.previousBestKg)}</span>
                </span>
                <span className="font-display text-2xl leading-none text-acid">{formatKg(record.weightKg)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {firstTimes > 0 ? (
        <p className="text-sm text-stone">
          {firstTimes === 1
            ? "1 exercício feito pela primeira vez: ele já conta para a sua evolução."
            : `${firstTimes} exercícios feitos pela primeira vez: eles já contam para a sua evolução.`}
        </p>
      ) : null}

      <Link href="/inicio" className={cn(buttonVariants(), "w-full")}>
        Voltar ao início
      </Link>
      <h3 className="mt-4 text-sm font-semibold uppercase tracking-wider text-stone">Detalhes do treino</h3>
    </section>
  );
}
