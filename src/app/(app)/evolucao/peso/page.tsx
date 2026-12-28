import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck, Check, ChevronRight } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { LineChart } from "@/components/line-chart";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { WEIGH_IN_DAYS } from "@/lib/dates";
import { getBodyWeightOverview, type BodyWeight, type BodyWeightOverview } from "@/lib/data/body-weight";
import { parsePeriod, type Period } from "@/lib/data/progress";
import { formatDelta, formatKg, plural } from "@/lib/utils";
import { PeriodTabs } from "../period-tabs";
import { TrendBadge, trendOf } from "../trend-badge";
import { saveBodyWeight } from "./actions";
import { GoalForm } from "./goal-form";
import { WeekdayForm } from "./weekday-form";
import { WeightForm } from "./weight-form";

export const metadata: Metadata = { title: "Peso corporal" };

// Datas de pesagem são só dia (sem hora): formatadas em UTC para não "voltarem" um dia
const longDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayShort = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const mediumDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const kgNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

type Props = PageProps<"/evolucao/peso">;

export default function BodyWeightPage({ searchParams }: Props) {
  return (
    <>
      <BackLink href="/evolucao" label="Evolução" />
      <PageHeader eyebrow="Acompanhamento" title="Peso corporal" />
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: Pick<Props, "searchParams">) {
  const query = await searchParams;
  const period = parsePeriod(query.periodo);
  const data = await getBodyWeightOverview(period);
  const notice = query.aviso === "salvo" ? "Pesagem atualizada." : query.aviso === "excluido" ? "Pesagem excluída." : null;

  return (
    <>
      {notice ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          {notice}
        </p>
      ) : null}

      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl uppercase">Registrar pesagem</h2>
          <Reminder data={data} />
        </div>
        <WeightForm action={saveBodyWeight} today={data.today} submitLabel="Salvar pesagem" />
      </Card>

      <Card>
        <WeekdayForm weekdays={data.weighInWeekdays} />
      </Card>

      <Goal data={data} />

      {data.total === 0 ? (
        <Card className="py-8 text-center text-sm text-stone">
          Suas pesagens aparecem aqui, com o gráfico de evolução.
        </Card>
      ) : (
        <>
          <CurrentWeight data={data} />
          <Evolution data={data} period={period} />
          <RecordList records={data.records} />
        </>
      )}
    </>
  );
}

function Reminder({ data }: { data: BodyWeightOverview }) {
  if (data.weighInWeekdays.length === 0) {
    return <p className="text-sm text-stone">Pese-se sempre nas mesmas condições para comparar melhor.</p>;
  }
  const todayIndex = asDate(data.today).getUTCDay();
  // O dia de pesagem mais próximo (hoje conta como 0)
  const next = data.weighInWeekdays
    .map((day) => ({ day, daysUntil: (day - todayIndex + 7) % 7 }))
    .sort((a, b) => a.daysUntil - b.daysUntil)[0];
  const daysUntil = next.daysUntil;
  const weighedToday = data.latest?.measuredOn === data.today;

  if (daysUntil === 0) {
    return (
      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
        <CalendarCheck className="size-4" aria-hidden />
        {weighedToday ? "Pesagem de hoje registrada." : "Hoje é dia de pesagem."}
      </p>
    );
  }
  return (
    <p className="text-sm text-stone">
      Próxima pesagem: {WEIGH_IN_DAYS[next.day]} ({daysUntil === 1 ? "amanhã" : `em ${daysUntil} dias`}).
    </p>
  );
}

function Goal({ data }: { data: BodyWeightOverview }) {
  const { goalKg, goalDate, latest, first, today } = data;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl uppercase">Meta de peso</h2>
        {goalKg === null ? <p className="text-sm text-stone">Defina o peso que você quer alcançar e acompanhe quanto falta.</p> : null}
      </div>
      {goalKg !== null && latest ? <GoalProgress goalKg={goalKg} current={latest.weightKg} start={first?.weightKg ?? latest.weightKg} goalDate={goalDate} today={today} /> : null}
      {goalKg !== null && !latest ? (
        <p className="text-sm text-stone">Registre uma pesagem para acompanhar quanto falta.</p>
      ) : null}
      <GoalForm goalKg={goalKg} goalDate={goalDate} today={today} />
    </Card>
  );
}

/**
 * Quanto falta para a meta e o progresso desde a primeira pesagem.
 * Funciona para perder ou ganhar peso: a direção vem da posição da meta.
 */
function GoalProgress({
  goalKg,
  current,
  start,
  goalDate,
  today,
}: {
  goalKg: number;
  current: number;
  start: number;
  goalDate: string | null;
  today: string;
}) {
  const losing = goalKg < start || (goalKg === start && goalKg < current);
  const remaining = losing ? current - goalKg : goalKg - current;
  const reached = remaining <= 0.05;
  const total = Math.abs(start - goalKg);
  const progress = reached ? 1 : total === 0 ? 0 : Math.min(Math.max((total - remaining) / total, 0), 1);
  const percent = Math.round(progress * 100);

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-end gap-x-3 gap-y-1">
        {reached ? (
          <span className="font-display text-4xl uppercase leading-none text-acid">Meta atingida</span>
        ) : (
          <>
            <span className="font-display text-5xl leading-none">{formatKg(remaining)}</span>
            <span className="mb-1 text-sm text-stone">{losing ? "para perder" : "para ganhar"}</span>
          </>
        )}
      </p>
      <div
        role="progressbar"
        aria-label="Progresso da meta de peso"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2.5 overflow-hidden rounded-full bg-ink-line"
      >
        <div className="h-full rounded-full bg-acid" style={{ width: `${percent}%` }} />
      </div>
      <dl className="grid grid-cols-3 text-xs">
        <div>
          <dt className="text-stone">Início</dt>
          <dd className="font-semibold">{formatKg(start)}</dd>
        </div>
        <div className="text-center">
          <dt className="text-stone">Atual</dt>
          <dd className="font-semibold">{formatKg(current)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-stone">Meta</dt>
          <dd className="font-semibold text-acid">{formatKg(goalKg)}</dd>
        </div>
      </dl>
      {goalDate && !reached ? <GoalDeadline goalDate={goalDate} today={today} remaining={remaining} /> : null}
    </div>
  );
}

/** Prazo da meta: tempo que falta e o ritmo semanal para chegar lá. */
function GoalDeadline({ goalDate, today, remaining }: { goalDate: string; today: string; remaining: number }) {
  const days = Math.round((asDate(goalDate).getTime() - asDate(today).getTime()) / 86_400_000);
  const when = mediumDate.format(asDate(goalDate));

  if (days < 0) {
    return (
      <p className="rounded-2xl bg-ink px-4 py-3 text-sm text-stone">
        Prazo encerrado em {when}. Defina uma nova data para continuar acompanhando.
      </p>
    );
  }

  const weeks = days / 7;
  const timeLeft =
    days === 0 ? "termina hoje" : days < 14 ? `faltam ${plural(days, "dia", "dias")}` : `faltam ${plural(Math.round(weeks), "semana", "semanas")}`;
  const pace = remaining / Math.max(weeks, 1);

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm">
      <p>
        <span className="text-stone">Até </span>
        <span className="font-semibold">{when}</span>
        <span className="block text-xs text-stone">{timeLeft}</span>
      </p>
      <p className="text-right">
        <span className="font-semibold">≈ {kgNumber.format(pace)} kg</span>
        <span className="block text-xs text-stone">por semana</span>
      </p>
    </div>
  );
}

function CurrentWeight({ data }: { data: BodyWeightOverview }) {
  const { latest, previous } = data;
  if (!latest) return null;
  const delta = previous ? latest.weightKg - previous.weightKg : null;

  return (
    <dl>
      <Card className="flex flex-col gap-1.5 p-4">
        <dt className="text-xs font-medium text-stone">Peso atual</dt>
        <dd className="flex flex-wrap items-end gap-x-3 gap-y-1">
          <span className="font-display text-5xl leading-none">{formatKg(latest.weightKg)}</span>
          {delta !== null ? (
            <TrendBadge trend={trendOf(delta)} className="mb-1">
              {formatDelta(delta)} vs. anterior
            </TrendBadge>
          ) : null}
        </dd>
        <dd className="text-xs text-stone">em {longDate.format(asDate(latest.measuredOn))}</dd>
      </Card>
    </dl>
  );
}

/** Variação e faixa de peso dentro do período escolhido. */
function PeriodStats({ records }: { records: BodyWeight[] }) {
  if (records.length === 0) return null;
  const first = records[records.length - 1];
  const newest = records[0];
  const periodDelta = records.length > 1 ? newest.weightKg - first.weightKg : null;
  const weights = records.map((record) => record.weightKg);

  return (
    <dl className="grid grid-cols-2 gap-2">
      <Card className="flex flex-col gap-1.5 p-3">
        <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">No período</dt>
        <dd className="font-display text-3xl leading-none">{periodDelta !== null ? formatDelta(periodDelta) : "—"}</dd>
        <dd className="text-xs text-stone">
          {periodDelta !== null ? `desde ${shortDate.format(asDate(first.measuredOn))}` : plural(records.length, "pesagem", "pesagens")}
        </dd>
      </Card>
      <Card className="flex flex-col gap-1.5 p-3">
        <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">Mín. · Máx.</dt>
        <dd className="font-display text-3xl leading-none break-words">
          {weights.length > 0 ? `${kgNumber.format(Math.min(...weights))}–${kgNumber.format(Math.max(...weights))}` : "—"}
        </dd>
        <dd className="text-xs text-stone">kg · {plural(records.length, "pesagem", "pesagens")} no período</dd>
      </Card>
    </dl>
  );
}

function Evolution({ data, period }: { data: BodyWeightOverview; period: Period }) {
  const { records } = data;
  return (
    <section aria-labelledby="grafico-titulo" className="flex flex-col gap-3">
      <h2 id="grafico-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Evolução
      </h2>
      <PeriodTabs basePath="/evolucao/peso" active={period} />
      <PeriodStats records={records} />
      <Card className="p-4">
        {records.length < 2 ? (
          <p className="py-6 text-center text-sm text-stone">
            {records.length === 0
              ? "Nenhuma pesagem nesse período."
              : "Registre pelo menos duas pesagens no período para ver o gráfico."}
          </p>
        ) : (
          <LineChart
            label="Peso corporal"
            unit="kg"
            points={[...records]
              .reverse()
              .map((record) => ({ date: record.measuredOn, value: record.weightKg, detail: record.notes ?? undefined }))}
          />
        )}
      </Card>
    </section>
  );
}

function RecordList({ records }: { records: BodyWeight[] }) {
  if (records.length === 0) return null;
  return (
    <section aria-labelledby="pesagens-titulo" className="flex flex-col gap-3">
      <h2 id="pesagens-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Pesagens
      </h2>
      <ol className="flex flex-col gap-2">
        {records.map((record, index) => {
          const older = records[index + 1];
          const delta = older ? record.weightKg - older.weightKg : null;
          return (
            <li key={record.id}>
              <Link
                href={`/evolucao/peso/${record.id}`}
                aria-label={`Editar pesagem de ${longDate.format(asDate(record.measuredOn))}`}
                className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {mediumDate.format(asDate(record.measuredOn))}
                    <span className="font-normal text-stone"> · {weekdayShort.format(asDate(record.measuredOn)).replace(".", "")}</span>
                  </span>
                  {record.notes ? <span className="block text-sm text-stone">{record.notes}</span> : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-display text-xl leading-none">{formatKg(record.weightKg)}</span>
                  {delta !== null ? <TrendBadge trend={trendOf(delta)}>{formatDelta(delta)}</TrendBadge> : null}
                </span>
                <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
