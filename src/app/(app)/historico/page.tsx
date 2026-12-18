import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, ChevronRight, Play } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dayParts, formatDuration, formatTime, monthKey, monthLabel } from "@/lib/dates";
import { getSessionHistory, parseCursor, type SessionSummary } from "@/lib/data/history";
import { cn, formatKg, plural } from "@/lib/utils";
import { HistoryPagination } from "./pagination";
import { HistoryTabs } from "./history-tabs";

export const metadata: Metadata = { title: "Histórico" };

export default function HistoryPage({ searchParams }: PageProps<"/historico">) {
  return (
    <>
      <PageHeader eyebrow="Seus registros" title="Histórico" />
      <HistoryTabs active="sessoes" />
      <Suspense fallback={<ListSkeleton />}>
        <SessionList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SessionList({ searchParams }: { searchParams: PageProps<"/historico">["searchParams"] }) {
  const query = await searchParams;
  const before = parseCursor(query.antes);
  const { items, nextCursor } = await getSessionHistory(before);
  const notice =
    query.aviso === "excluido" ? (
      <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
        <Check className="size-4" aria-hidden />
        Treino excluído do histórico.
      </p>
    ) : null;

  if (items.length === 0 && !before) {
    return (
      <>
        {notice}
        <Card className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="font-display text-3xl uppercase">Nada por aqui ainda</p>
          <p className="text-sm text-stone">Os treinos que você finalizar aparecem aqui, organizados por data.</p>
          <Link href="/inicio" className={buttonVariants({ size: "sm" })}>
            <Play className="size-4" aria-hidden fill="currentColor" />
            Começar um treino
          </Link>
        </Card>
      </>
    );
  }

  // Agrupa por mês, no fuso local
  const months: { key: string; label: string; sessions: SessionSummary[] }[] = [];
  for (const session of items) {
    const key = monthKey(session.startedAt);
    const last = months.at(-1);
    if (last?.key === key) last.sessions.push(session);
    else months.push({ key, label: monthLabel(session.startedAt), sessions: [session] });
  }

  return (
    <>
      {notice}
      {months.map((month) => (
        <section key={month.key} aria-labelledby={`mes-${month.key}`} className="flex flex-col gap-3">
          <h2 id={`mes-${month.key}`} className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl uppercase">{month.label}</span>
            <span className="text-sm text-stone">{plural(month.sessions.length, "treino")}</span>
          </h2>
          <ol className="flex flex-col gap-2">
            {month.sessions.map((session) => (
              <li key={session.id}>
                <SessionItem session={session} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      <HistoryPagination
        basePath="/historico"
        nextCursor={nextCursor}
        isFirstPage={!before}
        olderLabel="Ver treinos mais antigos"
      />
    </>
  );
}

function SessionItem({ session }: { session: SessionSummary }) {
  const { day, weekday } = dayParts(session.startedAt);
  const inProgress = session.status === "in_progress";
  const totals =
    session.setCount === 0
      ? "Nenhuma série registrada"
      : [
          plural(session.exerciseCount, "exercício"),
          plural(session.setCount, "série"),
          session.volumeKg > 0 ? formatKg(session.volumeKg) : null,
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <Link
      href={`/sessoes/${session.id}`}
      className="flex items-center gap-4 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
    >
      <span
        className={cn(
          "flex size-14 shrink-0 flex-col items-center justify-center rounded-xl",
          inProgress ? "bg-acid text-ink" : "bg-ink",
        )}
      >
        <span className="font-display text-2xl leading-none">{day}</span>
        <span className={cn("text-[11px] font-semibold uppercase", inProgress ? "text-ink" : "text-stone")}>
          {weekday}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words font-semibold">{session.workoutName}</span>
        <span className="block text-sm text-stone">
          {inProgress ? (
            <span className="font-semibold text-acid">Em andamento</span>
          ) : (
            `${formatTime(session.startedAt)} · ${formatDuration(session.startedAt, session.finishedAt ?? session.startedAt)}`
          )}
        </span>
        <span className="block text-sm text-stone">{totals}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-2xl bg-ink-soft" />
      ))}
    </div>
  );
}
