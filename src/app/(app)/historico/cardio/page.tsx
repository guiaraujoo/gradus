import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, ChevronRight, Plus } from "lucide-react";
import { CardioIcon } from "@/components/cardio-icon";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cardioLabel, formatMinutes } from "@/lib/cardio";
import { cardioStats, getCardioHistory, getCardioWeek, type Cardio } from "@/lib/data/cardio";
import { parseCursor } from "@/lib/data/history";
import { dayParts, formatTime, monthKey, monthLabel } from "@/lib/dates";
import { cn, plural } from "@/lib/utils";
import { HistoryPagination } from "../pagination";
import { HistoryTabs } from "../history-tabs";

export const metadata: Metadata = { title: "Histórico de cardio" };

const km = (value: number) => `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: value < 10 ? 2 : 1 }).format(value)} km`;

export default function CardioHistoryPage({ searchParams }: PageProps<"/historico/cardio">) {
  return (
    <>
      <PageHeader eyebrow="Seus registros" title="Histórico" />
      <HistoryTabs active="cardio" />
      <Link href="/cardio/novo" className={cn(buttonVariants(), "w-full")}>
        <Plus className="size-4" aria-hidden />
        Registrar cardio
      </Link>
      <Suspense fallback={<ListSkeleton />}>
        <CardioList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CardioList({ searchParams }: { searchParams: PageProps<"/historico/cardio">["searchParams"] }) {
  const query = await searchParams;
  const before = parseCursor(query.antes);
  const [{ items, nextCursor }, week] = await Promise.all([getCardioHistory(before), getCardioWeek()]);
  const notice = query.aviso === "excluido" ? "Atividade excluída." : null;

  const noticeLine = notice ? (
    <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
      <Check className="size-4" aria-hidden />
      {notice}
    </p>
  ) : null;

  if (items.length === 0 && !before) {
    return (
      <>
        {noticeLine}
        <Card className="flex flex-col items-center gap-2 py-10 text-center">
          <p className="font-display text-3xl uppercase">Nenhum cardio ainda</p>
          <p className="text-sm text-stone">Esteira, bike, corrida... o que você registrar aparece aqui.</p>
        </Card>
      </>
    );
  }

  const months: { key: string; label: string; items: Cardio[] }[] = [];
  for (const item of items) {
    const key = monthKey(item.performedAt);
    const last = months.at(-1);
    if (last?.key === key) last.items.push(item);
    else months.push({ key, label: monthLabel(item.performedAt), items: [item] });
  }

  return (
    <>
      {noticeLine}
      {!before ? (
        <section aria-labelledby="semana-cardio">
          <h2 id="semana-cardio" className="mb-2 text-[11px] font-medium uppercase tracking-wider text-stone">
            Últimos 7 dias
          </h2>
          <dl className="grid grid-cols-3 gap-2">
            {[
              { label: "Atividades", value: String(week.count) },
              { label: "Tempo", value: week.minutes > 0 ? formatMinutes(week.minutes) : "—" },
              { label: "Distância", value: week.distanceKm > 0 ? km(week.distanceKm) : "—" },
            ].map((stat) => (
              <Card key={stat.label} className="flex flex-col gap-1 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{stat.label}</dt>
                <dd className="truncate font-display text-2xl leading-none">{stat.value}</dd>
              </Card>
            ))}
          </dl>
        </section>
      ) : null}
      {months.map((month) => (
        <section key={month.key} aria-labelledby={`mes-${month.key}`} className="flex flex-col gap-3">
          <h2 id={`mes-${month.key}`} className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl uppercase">{month.label}</span>
            <span className="text-sm text-stone">{plural(month.items.length, "atividade")}</span>
          </h2>
          <ol className="flex flex-col gap-2">
            {month.items.map((item) => (
              <li key={item.id}>
                <CardioItem cardio={item} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      <HistoryPagination
        basePath="/historico/cardio"
        nextCursor={nextCursor}
        isFirstPage={!before}
        olderLabel="Ver atividades mais antigas"
      />
    </>
  );
}

function CardioItem({ cardio }: { cardio: Cardio }) {
  const { day, weekday } = dayParts(cardio.performedAt);
  const stats = cardioStats(cardio);
  const details = [
    formatMinutes(cardio.durationMinutes),
    stats.distanceKm !== null ? `${stats.distanceEstimated ? "≈ " : ""}${km(stats.distanceKm)}` : null,
    cardio.segments.length > 1 ? plural(cardio.segments.length, "trecho") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/cardio/${cardio.id}`}
      className="flex items-center gap-4 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
    >
      <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-ink">
        <span className="font-display text-2xl leading-none">{day}</span>
        <span className="text-[11px] font-semibold uppercase text-stone">{weekday}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-semibold">
          <CardioIcon modality={cardio.modality} className="size-4 shrink-0 text-violet-soft" />
          <span className="truncate">{cardioLabel(cardio.modality)}</span>
        </span>
        <span className="block text-sm text-stone">{formatTime(cardio.performedAt)}</span>
        <span className="block truncate text-sm text-stone">{details}</span>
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
