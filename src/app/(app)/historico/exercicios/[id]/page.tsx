import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChartLine, ChevronRight } from "lucide-react";
import { Sparkle } from "@/components/logo";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { dayParts, formatDate, formatLongDate, relativeDay } from "@/lib/dates";
import { getExerciseHistory, parseCursor, type ExerciseSession } from "@/lib/data/history";
import { cn, formatKg, plural } from "@/lib/utils";
import { HistoryPagination } from "../../pagination";

export const metadata: Metadata = { title: "Histórico do exercício" };

type Props = PageProps<"/historico/exercicios/[id]">;

export default function ExerciseHistoryPage({ params, searchParams }: Props) {
  return (
    <>
      <BackLink href="/historico/exercicios" label="Exercícios" />
      <Suspense fallback={<Card className="h-80 animate-pulse" />}>
        <ExerciseHistoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ExerciseHistoryContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const before = parseCursor(query.antes);
  const history = await getExerciseHistory(id, before);
  if (!history) notFound();

  const { summary, sessions } = history;
  const now = new Date();

  return (
    <>
      <header className="flex flex-col gap-2">
        {history.muscleGroup ? (
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">{history.muscleGroup}</p>
        ) : null}
        <h1 className="break-words font-display text-5xl uppercase leading-[0.9]">{history.name}</h1>
        {summary ? (
          <Link
            href={`/evolucao/${history.exerciseId}`}
            className="hit-area inline-flex items-center gap-1 self-start text-sm font-semibold text-acid hover:underline"
          >
            <ChartLine className="size-4" aria-hidden />
            Ver evolução da carga
          </Link>
        ) : null}
      </header>

      {summary ? (
        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Sessões" value={String(summary.sessionCount)} />
          <Stat label="Recorde" value={summary.bestWeightKg > 0 ? formatKg(summary.bestWeightKg) : "—"} />
          <Stat label="Última vez" value={relativeDay(summary.lastPerformedAt, now)} />
        </dl>
      ) : null}

      {sessions.items.length === 0 ? (
        <Card className="py-10 text-center text-sm text-stone">
          Você ainda não registrou séries deste exercício em um treino finalizado.
        </Card>
      ) : (
        <section aria-label="Sessões com este exercício" className="flex flex-col gap-3">
          <ol className="flex flex-col gap-3">
            {sessions.items.map((session) => (
              <li key={session.sessionId}>
                <SessionCard session={session} recordKg={summary?.bestWeightKg ?? 0} />
              </li>
            ))}
          </ol>
          <HistoryPagination
            basePath={`/historico/exercicios/${history.exerciseId}`}
            nextCursor={sessions.nextCursor}
            isFirstPage={!before}
            olderLabel="Ver sessões mais antigas"
          />
        </section>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex flex-col gap-1 p-3">
      <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{label}</dt>
      <dd className="font-display text-2xl leading-none break-words">{value}</dd>
    </Card>
  );
}

function SessionCard({ session, recordKg }: { session: ExerciseSession; recordKg: number }) {
  const { day, weekday } = dayParts(session.startedAt);
  const topWeight = Math.max(...session.sets.map((set) => set.weightKg));
  const volume = session.sets.reduce((total, set) => total + set.reps * set.weightKg, 0);
  const hasRecord = recordKg > 0 && topWeight === recordKg;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <Link href={`/sessoes/${session.sessionId}`} className="group flex items-center gap-3">
        <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-ink">
          <span className="font-display text-xl leading-none">{day}</span>
          <span className="text-[10px] font-semibold uppercase text-stone">{weekday}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words font-semibold group-hover:text-acid">{session.workoutName}</span>
          <span className="block text-sm text-stone">{formatDate(session.startedAt)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
      </Link>

      <table className="w-full text-sm">
        <caption className="sr-only">Séries de {formatLongDate(session.startedAt)}</caption>
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-stone">
            <th scope="col" className="w-12 pb-1 text-left font-semibold">
              Série
            </th>
            <th scope="col" className="pb-1 text-left font-semibold">
              Carga × reps
            </th>
          </tr>
        </thead>
        <tbody>
          {session.sets.map((set, index) => {
            const top = set.weightKg === topWeight && topWeight > 0;
            return (
              <tr key={set.setNumber} className="border-t border-ink-line">
                <td className="py-2 font-display text-lg leading-none text-stone">{index + 1}</td>
                <td className="py-2">
                  <span className={cn("font-semibold", top && "text-acid")}>
                    {formatKg(set.weightKg)} × {set.reps}
                  </span>
                  {set.notes ? <span className="block text-xs text-stone">“{set.notes}”</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p className="flex items-center justify-between gap-2 text-xs text-stone">
        <span>
          {plural(session.sets.length, "série")} · {formatKg(volume)} de volume
        </span>
        {hasRecord ? (
          <span className="inline-flex items-center gap-1 font-semibold text-acid">
            <Sparkle className="size-3.5" />
            Recorde
          </span>
        ) : null}
      </p>
    </Card>
  );
}
