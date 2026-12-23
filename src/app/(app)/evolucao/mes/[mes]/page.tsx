import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Scale, Target, TrendingUp, Trophy } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Sparkle } from "@/components/logo";
import { Card } from "@/components/ui/card";
import { monthKey, monthLabel, monthStart, shiftMonth } from "@/lib/dates";
import { getMonthReport, isMonth, type MonthReport } from "@/lib/data/month-report";
import { cn, formatDelta, formatKg, formatPercent, plural } from "@/lib/utils";
import { ShareButton } from "./share-button";

export const metadata: Metadata = { title: "Resumo do mês" };

type Props = PageProps<"/evolucao/mes/[mes]">;

export default function MonthReportPage({ params }: Props) {
  return (
    <>
      <BackLink href="/evolucao" label="Evolução" />
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <Content params={params} />
      </Suspense>
    </>
  );
}

/** Nome do mês: "Novembro de 2026". */
function nameOf(month: string) {
  return monthLabel(new Date(monthStart(month).getTime() + 86_400_000));
}

async function Content({ params }: { params: Props["params"] }) {
  const { mes } = await params;
  await connection();
  const current = monthKey(new Date());
  if (!isMonth(mes) || mes > current) notFound();

  const report = await getMonthReport(mes);
  const [monthName, year] = nameOf(mes).split(" de ");
  const previousName = nameOf(shiftMonth(mes, -1)).split(" de ")[0].toLowerCase();
  const inProgress = mes === current;

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">
          Resumo do mês{inProgress ? " · até hoje" : ""}
        </p>
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-5xl uppercase leading-[0.9]">
            {monthName}
            <span className="block text-2xl text-stone">{year}</span>
          </h1>
          <nav aria-label="Outros meses" className="flex gap-2">
            <MonthLink href={`/evolucao/mes/${shiftMonth(mes, -1)}`} label="Mês anterior">
              <ChevronLeft className="size-5" aria-hidden />
            </MonthLink>
            <MonthLink href={inProgress ? null : `/evolucao/mes/${shiftMonth(mes, 1)}`} label="Próximo mês">
              <ChevronRight className="size-5" aria-hidden />
            </MonthLink>
          </nav>
        </div>
      </header>

      {report.sessions === 0 && report.cardio.count === 0 ? (
        <Card className="py-10 text-center text-sm text-stone">
          {inProgress ? "Nenhum treino neste mês ainda. Bora começar?" : "Nenhum treino registrado neste mês."}
        </Card>
      ) : (
        <Report report={report} monthName={monthName} previousName={previousName} inProgress={inProgress} />
      )}
    </>
  );
}

function MonthLink({ href, label, children }: { href: string | null; label: string; children: ReactNode }) {
  const className = "flex size-11 items-center justify-center rounded-full bg-ink-soft ring-1 ring-ink-line";
  if (!href) {
    return (
      <span aria-hidden className={cn(className, "opacity-40")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={cn(className, "hover:bg-ink-line")}>
      {children}
    </Link>
  );
}

function Report({
  report,
  monthName,
  previousName,
  inProgress,
}: {
  report: MonthReport;
  monthName: string;
  previousName: string;
  /** Mês atual: comparar com o mês anterior inteiro não é justo. */
  inProgress: boolean;
}) {
  const sessionDelta = report.sessions - report.previous.sessions;
  const volumeChange = formatPercent(report.previous.volumeKg, report.volumeKg);
  const weightDelta = report.bodyWeight ? report.bodyWeight.lastKg - report.bodyWeight.firstKg : null;

  const shareLines = [
    `Meu ${monthName.toLowerCase()} no Gradus:`,
    `${plural(report.sessions, "treino", "treinos")} em ${plural(report.activeDays, "dia ativo", "dias ativos")}`,
    report.volumeKg > 0 ? `${formatKg(report.volumeKg)} de volume` : null,
    report.records.length > 0 ? `${plural(report.records.length, "recorde", "recordes")} de carga` : null,
    report.topExercise ? `${report.topExercise.name}: força +${report.topExercise.percent.toLocaleString("pt-BR")}%` : null,
  ].filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-acid p-6 text-ink">
        <Sparkle className="absolute top-5 right-5 size-7" />
        <p className="text-xs font-semibold uppercase tracking-wider">Treinos no mês</p>
        <p className="font-display text-8xl leading-none">{report.sessions}</p>
        <p className="mt-1 font-semibold">
          {plural(report.activeDays, "dia ativo", "dias ativos")} · {plural(report.activeWeeks, "semana", "semanas")} com treino
        </p>
        <p className="mt-3 text-sm">
          {report.previous.sessions === 0
            ? `Nenhum treino em ${previousName} para comparar.`
            : inProgress
              ? `Até agora. ${previousName.charAt(0).toUpperCase() + previousName.slice(1)} inteiro teve ${plural(report.previous.sessions, "treino", "treinos")}.`
            : sessionDelta === 0
              ? `O mesmo número de ${previousName}.`
              : `${sessionDelta > 0 ? "+" : "−"}${plural(Math.abs(sessionDelta), "treino", "treinos")} em relação a ${previousName}.`}
        </p>
      </section>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Volume" value={formatKg(report.volumeKg)} hint={
            inProgress && report.previous.volumeKg > 0
              ? `${previousName}: ${formatKg(report.previous.volumeKg)}`
              : volumeChange
                ? `${volumeChange} vs. ${previousName}`
                : "carga × repetições"
          } />
        <Stat label="Séries" value={String(report.sets)} hint="registradas" />
        <Stat label="Tempo treinando" value={formatMinutes(report.totalMinutes)} hint="nas sessões de musculação" />
        <Stat
          label="Cardio"
          value={report.cardio.count > 0 ? formatMinutes(report.cardio.minutes) : "—"}
          hint={report.cardio.count > 0 ? plural(report.cardio.count, "sessão", "sessões") : "nenhuma sessão"}
        />
      </dl>

      {report.topExercise ? (
        <Link
          href={`/evolucao/${report.topExercise.exerciseId}?grafico=1rm`}
          className="flex items-center gap-4 rounded-3xl bg-violet-soft p-5 text-ink hover:opacity-90"
        >
          <TrendingUp className="size-8 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-wider">O que mais evoluiu</span>
            <span className="block font-display text-3xl uppercase leading-tight">{report.topExercise.name}</span>
            <span className="block text-sm">
              Força estimada {formatKg(report.topExercise.fromKg)} → {formatKg(report.topExercise.toKg)} (+
              {report.topExercise.percent.toLocaleString("pt-BR")}%)
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : null}

      <section aria-labelledby="recordes-titulo" className="flex flex-col gap-3">
        <h2 id="recordes-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Recordes de carga
        </h2>
        {report.records.length === 0 ? (
          <Card className="text-sm text-stone">Nenhum recorde de carga neste mês. O próximo vem!</Card>
        ) : (
          <Card className="flex flex-col divide-y divide-ink-line p-0">
            {report.records.map((record) => (
              <Link
                key={record.exerciseId}
                href={`/evolucao/${record.exerciseId}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-ink-line/40"
              >
                <Trophy className="size-5 shrink-0 text-acid" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{record.name}</span>
                  <span className="block text-sm text-stone">antes: {formatKg(record.previousBestKg)}</span>
                </span>
                <span className="text-right">
                  <span className="block font-display text-2xl leading-none">{formatKg(record.weightKg)}</span>
                  <span className="text-xs font-semibold text-acid">{formatDelta(record.weightKg - record.previousBestKg)}</span>
                </span>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <section aria-label="Mais do mês" className="flex flex-col gap-2">
        {report.goal ? (
          <Highlight icon={<Target className="size-5" aria-hidden />} title="Meta semanal">
            {report.goal.weeks === 0
              ? `Meta de ${plural(report.goal.days, "dia", "dias")} por semana. Nenhuma semana inteira do mês terminou ainda.`
              : `${report.goal.weeksMet} de ${plural(report.goal.weeks, "semana", "semanas")} batendo a meta de ${plural(report.goal.days, "dia", "dias")}.`}
          </Highlight>
        ) : null}
        {report.favoriteWorkout ? (
          <Highlight icon={<Dumbbell className="size-5" aria-hidden />} title="Treino mais feito">
            {report.favoriteWorkout.name} · {plural(report.favoriteWorkout.count, "vez", "vezes")}
          </Highlight>
        ) : null}
        {report.bodyWeight && weightDelta !== null ? (
          <Highlight icon={<Scale className="size-5" aria-hidden />} title="Peso corporal">
            {report.bodyWeight.firstOn === report.bodyWeight.lastOn
              ? `${formatKg(report.bodyWeight.lastKg)} (uma pesagem no mês)`
              : `${formatKg(report.bodyWeight.firstKg)} → ${formatKg(report.bodyWeight.lastKg)} (${formatDelta(weightDelta)})`}
          </Highlight>
        ) : null}
      </section>

      <ShareButton title={`Meu ${monthName.toLowerCase()} no Gradus`} text={shareLines.join("\n")} />
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <dt className="text-xs font-medium uppercase tracking-wider text-stone">{label}</dt>
      <dd className="font-display text-3xl leading-none">{value}</dd>
      <dd className="text-xs text-stone">{hint}</dd>
    </Card>
  );
}

function Highlight({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-violet-soft">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium uppercase tracking-wider text-stone">{title}</span>
        <span className="block font-semibold">{children}</span>
      </span>
    </Card>
  );
}

/** "45 min" ou "12h 30". */
function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}`;
}
