import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Sparkle } from "@/components/logo";
import { BackLink } from "@/components/back-link";
import { LineChart } from "@/components/line-chart";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { dayKey, formatShortDate } from "@/lib/dates";
import {
  getExerciseProgress,
  parsePeriod,
  trendBetween,
  type ComparedSet,
  type ExerciseProgressDetail,
  type Period,
  type SessionStat,
} from "@/lib/data/progress";
import { cn, formatDelta, formatKg, formatPercent, plural } from "@/lib/utils";
import { PeriodTabs } from "../period-tabs";
import { TrendBadge, trendOf } from "../trend-badge";

export const metadata: Metadata = { title: "Progressão do exercício" };

type Props = PageProps<"/evolucao/[id]">;

export default function ExerciseProgressPage({ params, searchParams }: Props) {
  return (
    <>
      <BackLink href="/evolucao" label="Evolução" />
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const period = parsePeriod(query.periodo);
  const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
  const data = await getExerciseProgress(id, period, { a: one(query.a), b: one(query.b) });
  if (!data) notFound();

  const basePath = `/evolucao/${data.exerciseId}`;

  return (
    <>
      <header className="flex flex-col gap-2">
        {data.muscleGroup ? (
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">{data.muscleGroup}</p>
        ) : null}
        <h1 className="break-words font-display text-5xl uppercase leading-[0.9]">{data.name}</h1>
      </header>

      {data.allTimeSessions === 0 ? (
        <Card className="py-10 text-center text-sm text-stone">
          Você ainda não fez este exercício em um treino finalizado.
        </Card>
      ) : (
        <>
          <PeriodTabs basePath={basePath} active={period} />
          {data.sessions.length === 0 ? (
            <Card className="flex flex-col items-center gap-3 py-8 text-center text-sm text-stone">
              Nenhuma sessão deste exercício nesse período.
              <Link href={`${basePath}?periodo=tudo`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                Ver todo o histórico
              </Link>
            </Card>
          ) : (
            <>
              <ProgressChart data={data} basePath={basePath} period={period} metric={parseMetric(query.grafico)} />
              <Indicators data={data} />
              <Comparison data={data} basePath={basePath} period={period} />
              <SessionList sessions={data.sessions} basePath={basePath} period={period} />
            </>
          )}
          <Link
            href={`/historico/exercicios/${data.exerciseId}`}
            className="hit-area inline-flex items-center gap-1 self-start text-sm font-semibold text-acid hover:underline"
          >
            Ver todas as séries no histórico
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------

const METRICS = [
  { value: "carga", label: "Carga máxima", unit: "kg", pick: (session: SessionStat) => session.topWeightKg },
  { value: "1rm", label: "1RM estimado", unit: "kg", pick: (session: SessionStat) => session.estimated1rmKg },
  { value: "volume", label: "Volume", unit: "kg", pick: (session: SessionStat) => session.volumeKg },
  { value: "reps", label: "Repetições", unit: "reps", pick: (session: SessionStat) => session.totalReps },
] as const;

type Metric = (typeof METRICS)[number]["value"];

function parseMetric(value: string | string[] | undefined): Metric {
  return METRICS.some((metric) => metric.value === value) ? (value as Metric) : "carga";
}

/**
 * Gráfico de evolução do exercício (F08). Uma medida por vez: carga, 1RM,
 * volume e repetições têm escalas diferentes e não dividem o mesmo eixo.
 */
function ProgressChart({
  data,
  basePath,
  period,
  metric,
}: {
  data: ExerciseProgressDetail;
  basePath: string;
  period: Period;
  metric: Metric;
}) {
  const current = METRICS.find((item) => item.value === metric) ?? METRICS[0];
  const points = [...data.sessions]
    .reverse()
    .flatMap((session) => {
      const value = current.pick(session);
      return value === null ? [] : [{ date: dayKey(session.startedAt), value, detail: session.workoutName }];
    });

  return (
    <section aria-labelledby="grafico-titulo" className="flex flex-col gap-3">
      <h2 id="grafico-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Evolução
      </h2>
      <Card className="flex flex-col gap-4 p-4">
        <nav aria-label="Medida do gráfico" className="flex flex-wrap gap-1.5">
          {METRICS.map((item) => (
            <Link
              key={item.value}
              href={`${basePath}?periodo=${period}&grafico=${item.value}`}
              scroll={false}
              aria-current={item.value === metric ? "page" : undefined}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors",
                item.value === metric ? "bg-paper text-ink ring-paper" : "text-stone ring-ink-line hover:text-paper",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {points.length < 2 ? (
          <p className="py-6 text-center text-sm text-stone">
            {metric === "1rm" && data.sessions.length >= 2
              ? "O 1RM estimado precisa de séries de 1 a 12 repetições com carga em pelo menos duas sessões."
              : "Faça este exercício em pelo menos duas sessões no período para ver o gráfico."}
          </p>
        ) : (
          <LineChart key={metric} label={`${current.label} de ${data.name}`} unit={current.unit} points={points} />
        )}
      </Card>
    </section>
  );
}

function Indicators({ data }: { data: ExerciseProgressDetail }) {
  const { sessions } = data;
  const latest = sessions[0];
  const first = sessions[sessions.length - 1];
  const several = sessions.length > 1;
  const best = sessions.reduce((top, session) => (session.topWeightKg > top.topWeightKg ? session : top), latest);
  const with1rm = sessions.filter((session) => session.estimated1rmKg !== null);
  const latest1rm = with1rm[0]?.estimated1rmKg ?? null;
  const first1rm = with1rm[with1rm.length - 1]?.estimated1rmKg ?? null;

  const weightDelta = latest.topWeightKg - first.topWeightKg;
  const oneRmDelta = latest1rm !== null && first1rm !== null ? latest1rm - first1rm : null;

  return (
    <section aria-labelledby="indicadores-titulo" className="flex flex-col gap-3">
      <h2 id="indicadores-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        No período
      </h2>
      <dl className="grid grid-cols-2 gap-2">
        <Tile label="Carga máxima" value={formatKg(latest.topWeightKg)} hint="na última sessão">
          {several ? (
            <TrendBadge trend={trendOf(weightDelta)}>
              {formatDelta(weightDelta)}
              {formatPercent(first.topWeightKg, latest.topWeightKg) && weightDelta !== 0
                ? ` (${formatPercent(first.topWeightKg, latest.topWeightKg)})`
                : ""}
            </TrendBadge>
          ) : null}
          {several ? <span className="text-xs text-stone">desde {formatShortDate(first.startedAt)}</span> : null}
        </Tile>
        <Tile
          label="1RM estimado"
          value={latest1rm !== null ? formatKg(latest1rm) : "—"}
          hint={latest1rm !== null ? "carga para 1 repetição" : "sem séries de 1 a 12 reps"}
        >
          {oneRmDelta !== null && with1rm.length > 1 ? (
            <TrendBadge trend={trendOf(oneRmDelta)}>{formatDelta(oneRmDelta)}</TrendBadge>
          ) : null}
        </Tile>
        <Tile label="Melhor carga" value={formatKg(best.topWeightKg)} hint={formatShortDate(best.startedAt)}>
          {data.allTimeBestKg !== null && best.topWeightKg >= data.allTimeBestKg && best.topWeightKg > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-acid">
              <Sparkle className="size-3.5" />
              Recorde
            </span>
          ) : data.allTimeBestKg !== null ? (
            <span className="text-xs text-stone">recorde: {formatKg(data.allTimeBestKg)}</span>
          ) : null}
        </Tile>
        <Tile
          label="Sessões"
          value={String(sessions.length)}
          hint={sessions.length === data.allTimeSessions ? "todas as sessões" : `de ${data.allTimeSessions} no total`}
        />
      </dl>
      <p className="text-xs text-stone">
        A comparação usa a carga máxima de cada sessão. O 1RM estimado (fórmula de Epley) junta carga e repetições:
        mais repetições com o mesmo peso também contam como evolução.
      </p>
    </section>
  );
}

function Tile({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-1.5 p-3">
      <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{label}</dt>
      <dd className="flex flex-col gap-1.5">
        <span className="font-display text-3xl leading-none break-words">{value}</span>
        {hint ? <span className="text-xs text-stone">{hint}</span> : null}
        {children ? <span className="flex flex-wrap items-center gap-1.5">{children}</span> : null}
      </dd>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function sessionLabel(session: SessionStat) {
  return `${formatShortDate(session.startedAt)} · ${session.workoutName} · ${formatKg(session.topWeightKg)}`;
}

function Comparison({ data, basePath, period }: { data: ExerciseProgressDetail; basePath: string; period: Period }) {
  const { comparison, sessions } = data;

  return (
    <section id="comparar" aria-labelledby="comparar-titulo" className="flex scroll-mt-4 flex-col gap-3">
      <h2 id="comparar-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Comparar sessões
      </h2>

      {!comparison ? (
        <Card className="text-sm text-stone">Faça este exercício em mais uma sessão para comparar.</Card>
      ) : (
        <Card className="flex flex-col gap-4 p-4">
          <Form action={basePath} scroll={false} className="flex flex-col gap-2">
            <input type="hidden" name="periodo" value={period} />
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-stone">
              Antes
              <Select
                key={`a-${comparison.older.sessionId}`}
                name="a"
                defaultValue={comparison.older.sessionId}
                className="h-11 normal-case tracking-normal"
              >
                {sessions.map((session) => (
                  <option key={session.sessionId} value={session.sessionId}>
                    {sessionLabel(session)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-stone">
              Depois
              <Select
                key={`b-${comparison.newer.sessionId}`}
                name="b"
                defaultValue={comparison.newer.sessionId}
                className="h-11 normal-case tracking-normal"
              >
                {sessions.map((session) => (
                  <option key={session.sessionId} value={session.sessionId}>
                    {sessionLabel(session)}
                  </option>
                ))}
              </Select>
            </label>
            <Button type="submit" variant="secondary" size="sm">
              Comparar
            </Button>
          </Form>

          <ComparisonTable comparison={comparison} />
        </Card>
      )}
    </section>
  );
}

function ComparisonTable({ comparison }: { comparison: NonNullable<ExerciseProgressDetail["comparison"]> }) {
  const { older, newer, olderSets, newerSets } = comparison;
  const rows = Math.max(olderSets.length, newerSets.length);

  const summary: { label: string; before: number | null; after: number | null; unit: string }[] = [
    { label: "Carga máxima", before: older.topWeightKg, after: newer.topWeightKg, unit: "kg" },
    { label: "Repetições", before: older.totalReps, after: newer.totalReps, unit: "" },
    { label: "Volume", before: older.volumeKg, after: newer.volumeKg, unit: "kg" },
    { label: "1RM estimado", before: older.estimated1rmKg, after: newer.estimated1rmKg, unit: "kg" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">
          Séries em {formatShortDate(older.startedAt)} e em {formatShortDate(newer.startedAt)}
        </caption>
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-stone">
            <th scope="col" className="w-10 pb-2 text-left font-semibold">
              Série
            </th>
            <th scope="col" className="pb-2 text-left font-semibold">
              {formatShortDate(older.startedAt)}
            </th>
            <th scope="col" className="pb-2 text-left font-semibold">
              {formatShortDate(newer.startedAt)}
            </th>
            <th scope="col" className="w-20 pb-2 text-right font-semibold">
              Diferença
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, index) => {
            const before = olderSets[index];
            const after = newerSets[index];
            return (
              <tr key={index} className="border-t border-ink-line">
                <td className="py-2 font-display text-lg leading-none text-stone">{index + 1}</td>
                <td className="py-2">
                  <SetCell set={before} />
                </td>
                <td className="py-2">
                  <SetCell set={after} />
                </td>
                <td className="py-2 text-right">
                  <SetDelta before={before} after={after} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <dl className="flex flex-col divide-y divide-ink-line rounded-xl bg-ink px-3">
        {summary.map((item) => {
          const delta = item.before !== null && item.after !== null ? item.after - item.before : null;
          const unit = item.unit;
          return (
            <div key={item.label} className="flex flex-col gap-1 py-2.5 text-sm">
              <dt className="flex items-center justify-between gap-3 text-stone">
                {item.label}
                {delta !== null ? <TrendBadge trend={trendOf(delta)}>{formatDelta(delta, unit)}</TrendBadge> : null}
              </dt>
              <dd className="whitespace-nowrap font-semibold">
                {item.before === null ? "—" : unit ? formatKg(item.before) : item.before}
                <span className="text-stone"> → </span>
                {item.after === null ? "—" : unit ? formatKg(item.after) : item.after}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function SetCell({ set }: { set?: ComparedSet }) {
  if (!set) return <span className="text-stone">—</span>;
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-semibold">{formatKg(set.weightKg)}</span>
      <span className="text-xs text-stone">× {set.reps}</span>
    </span>
  );
}

function SetDelta({ before, after }: { before?: ComparedSet; after?: ComparedSet }) {
  if (!before || !after) return <span className="text-xs text-stone">{after ? "nova" : "—"}</span>;
  const weight = after.weightKg - before.weightKg;
  if (weight !== 0) return <TrendBadge trend={trendOf(weight)}>{formatDelta(weight)}</TrendBadge>;
  const reps = after.reps - before.reps;
  if (reps !== 0) return <TrendBadge trend={trendOf(reps)}>{formatDelta(reps, Math.abs(reps) === 1 ? "rep" : "reps")}</TrendBadge>;
  return <TrendBadge trend="same">igual</TrendBadge>;
}

// ---------------------------------------------------------------------------

function SessionList({ sessions, basePath, period }: { sessions: SessionStat[]; basePath: string; period: Period }) {
  return (
    <section aria-labelledby="sessoes-titulo" className="flex flex-col gap-3">
      <h2 id="sessoes-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Sessão a sessão
      </h2>
      <ol className="flex flex-col gap-2">
        {sessions.map((session, index) => {
          const previous = sessions[index + 1];
          const trend = previous ? trendBetween(previous, session) : null;
          const weightDelta = previous ? session.topWeightKg - previous.topWeightKg : 0;
          const content = (
            <>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-words font-semibold">
                  {formatShortDate(session.startedAt)} · {session.workoutName}
                </span>
                <span className="block text-sm text-stone">
                  {[
                    plural(session.setCount, "série"),
                    plural(session.totalReps, "rep", "reps"),
                    `${formatKg(session.volumeKg)} de volume`,
                  ].join(" · ")}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-display text-xl leading-none">{formatKg(session.topWeightKg)}</span>
                {trend ? (
                  <TrendBadge trend={trend}>
                    {weightDelta !== 0 ? formatDelta(weightDelta) : trend === "same" ? "igual" : trend === "up" ? "mais reps" : "menos reps"}
                  </TrendBadge>
                ) : (
                  <span className="text-xs text-stone">primeira</span>
                )}
              </span>
            </>
          );
          return (
            <li key={session.sessionId}>
              {previous ? (
                <Link
                  href={`${basePath}?periodo=${period}&a=${previous.sessionId}&b=${session.sessionId}#comparar`}
                  aria-label={`Comparar ${formatShortDate(session.startedAt)} com a sessão anterior`}
                  className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
