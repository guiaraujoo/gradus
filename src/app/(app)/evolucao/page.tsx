import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CalendarDays, ChevronDown, ChevronRight, Scale, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { monthKey, relativeDay } from "@/lib/dates";
import { getMuscleVolume, getStrengthGains, spanLabel, type MuscleVolume, type StrengthGain } from "@/lib/data/insights";
import { getProgressOverview, type ExerciseProgress, type ProgressGroup, type Trend } from "@/lib/data/progress";
import { formatDelta, formatKg, plural } from "@/lib/utils";
import { TrendBadge } from "./trend-badge";

export const metadata: Metadata = { title: "Evolução" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader eyebrow="Progressão" title="Evolução" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-2" aria-hidden>
            <div className="h-24 animate-pulse rounded-2xl bg-ink-soft" />
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-20 animate-pulse rounded-2xl bg-ink-soft" />
            ))}
          </div>
        }
      >
        <Overview />
      </Suspense>
      <Suspense fallback={null}>
        <MonthReportLink />
      </Suspense>
      <Link href="/evolucao/peso">
        <Card className="flex items-center gap-4 hover:bg-ink-line/40">
          <Scale className="size-7 shrink-0 text-violet-soft" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">Peso corporal</span>
            <span className="block text-sm text-stone">Registre pesagens e acompanhe a evolução</span>
          </span>
          <ChevronRight className="size-5 text-stone" aria-hidden />
        </Card>
      </Link>

    </>
  );
}

async function Overview() {
  const { exercises, groups } = await getProgressOverview();
  const now = new Date();

  if (exercises.length === 0) {
    return (
      <Card className="py-10 text-center text-sm text-stone">
        Finalize treinos com séries registradas para acompanhar a progressão de carga de cada exercício.
      </Card>
    );
  }

  const counts: Record<Trend, number> = { up: 0, same: 0, down: 0 };
  for (const exercise of exercises) if (exercise.trend) counts[exercise.trend] += 1;
  const compared = counts.up + counts.same + counts.down;

  return (
    <>
      {compared > 0 ? (
        <section aria-labelledby="resumo-titulo" className="flex flex-col gap-3">
          <h2 id="resumo-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
            Última sessão vs. anterior
          </h2>
          <dl className="grid grid-cols-3 gap-2">
            {(
              [
                ["up", "Evoluindo"],
                ["same", "Mantendo"],
                ["down", "Caindo"],
              ] as const
            ).map(([trend, label]) => (
              <Card key={trend} className="flex flex-col gap-1 p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{label}</dt>
                <dd className={`font-display text-4xl leading-none ${trend === "up" ? "text-acid" : trend === "down" ? "text-danger" : ""}`}>
                  {counts[trend]}
                </dd>
              </Card>
            ))}
          </dl>
        </section>
      ) : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-ink-soft" aria-hidden />}>
        <Insights />
      </Suspense>

      <section aria-labelledby="exercicios-titulo" className="flex flex-col gap-3">
        <h2 id="exercicios-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Progressão de carga
        </h2>
        <p className="-mt-1 text-sm text-stone">Abra um treino e toque num exercício para ver o gráfico e comparar sessões.</p>
        <div className="flex flex-col gap-2">
          {groups.map((group, index) => (
            <WorkoutGroup key={group.workoutId ?? "outros"} group={group} now={now} defaultOpen={index === 0} />
          ))}
        </div>
      </section>
    </>
  );
}

/** Um treino que abre e fecha, com a progressão de cada exercício dele. */
function WorkoutGroup({ group, now, defaultOpen }: { group: ProgressGroup; now: Date; defaultOpen: boolean }) {
  const up = group.exercises.filter((exercise) => exercise.trend === "up").length;
  const summary = [plural(group.exercises.length, "exercício", "exercícios"), up > 0 ? `${up} evoluindo` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <details open={defaultOpen} className="group rounded-3xl bg-ink-soft ring-1 ring-ink-line">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-3xl p-4 hover:bg-ink-line/40 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-2xl uppercase leading-tight">{group.name}</span>
          <span className="block text-sm text-stone">{summary}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-stone transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="flex flex-col gap-2 px-2 pb-2">
        {group.exercises.map((exercise) => (
          <li key={exercise.exerciseId}>
            <ExerciseItem exercise={exercise} now={now} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function ExerciseItem({ exercise, now }: { exercise: ExerciseProgress; now: Date }) {
  const { latest, previous, trend } = exercise;
  const weightDelta = previous ? latest.topWeightKg - previous.topWeightKg : 0;

  return (
    <Link
      href={`/evolucao/${exercise.exerciseId}`}
      className="flex items-center gap-3 rounded-2xl bg-ink p-4 hover:bg-ink-line/40"
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words font-semibold">{exercise.name}</span>
        <span className="block text-sm text-stone">
          {[exercise.muscleGroup, plural(exercise.sessionCount, "sessão", "sessões"), relativeDay(exercise.lastPerformedAt, now)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-display text-2xl leading-none">{formatKg(latest.topWeightKg)}</span>
        {trend ? (
          <TrendBadge trend={trend}>
            {weightDelta !== 0 ? formatDelta(weightDelta) : trend === "same" ? "igual" : trend === "up" ? "mais reps" : "menos reps"}
          </TrendBadge>
        ) : (
          <span className="text-xs text-stone">1ª sessão</span>
        )}
      </span>
      <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Força estimada e séries por grupo muscular
// ---------------------------------------------------------------------------

async function Insights() {
  const [strength, volume] = await Promise.all([getStrengthGains(), getMuscleVolume()]);
  return (
    <>
      {strength.length > 0 ? <StrengthSection gains={strength} /> : null}
      {volume.length > 0 ? <MuscleVolumeSection groups={volume} /> : null}
    </>
  );
}

function StrengthSection({ gains }: { gains: StrengthGain[] }) {
  const top = gains.slice(0, 5);
  const best = gains[0];
  return (
    <section aria-labelledby="forca-titulo" className="flex flex-col gap-3">
      <h2 id="forca-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Força estimada · 90 dias
      </h2>
      <Card className="flex flex-col gap-4 p-4">
        {best.percent > 0 ? (
          <p className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 size-6 shrink-0 text-acid" aria-hidden />
            <span>
              <strong className="font-semibold">{best.name}</strong>: sua força estimada subiu{" "}
              <strong className="font-semibold text-acid">{formatGain(best.percent)}</strong>{" "}
              {spanLabel(best.firstAt, best.latestAt)}.
            </span>
          </p>
        ) : (
          <p className="text-sm text-stone">Nenhum exercício ganhou força estimada no período ainda.</p>
        )}
        <ul className="flex flex-col divide-y divide-ink-line">
          {top.map((gain) => (
            <li key={gain.exerciseId}>
              <Link
                href={`/evolucao/${gain.exerciseId}?grafico=1rm`}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{gain.name}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-stone">
                    1RM {formatKg(gain.firstKg)} → {formatKg(gain.latestKg)} · {spanLabel(gain.firstAt, gain.latestAt)}
                  </span>
                </span>
                <TrendBadge trend={gain.percent > 0 ? "up" : gain.percent < 0 ? "down" : "same"}>
                  {gain.percent === 0 ? "igual" : formatGain(gain.percent)}
                </TrendBadge>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-stone">
          1RM estimado: a carga que você levantaria uma vez, calculada pelas suas séries de 1 a 12 repetições.
        </p>
      </Card>
    </section>
  );
}

function formatGain(percent: number) {
  const value = Math.abs(percent).toLocaleString("pt-BR", { maximumFractionDigits: percent % 1 === 0 ? 0 : 1 });
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${value}%`;
}

/** Barras horizontais: séries dos últimos 7 dias, com a média como traço. */
function MuscleVolumeSection({ groups }: { groups: MuscleVolume[] }) {
  const shown = groups.slice(0, 10);
  const max = Math.max(1, ...shown.map((group) => Math.max(group.sets, group.weeklyAverage)));
  const behind = shown.filter((group) => group.weeklyAverage >= 2 && group.sets < group.weeklyAverage * 0.6);
  const hasAverage = shown.some((group) => group.weeklyAverage > 0);

  return (
    <section aria-labelledby="grupos-titulo" className="flex flex-col gap-3">
      <h2 id="grupos-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Séries por grupo muscular · 7 dias
      </h2>
      <Card className="flex flex-col gap-4 p-4">
        <ul className="flex flex-col gap-3">
          {shown.map((group) => {
            const below = behind.includes(group);
            return (
              <li key={group.name} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold">{group.name}</span>
                  <span className="text-stone">
                    <strong className="font-semibold text-paper">{plural(group.sets, "série", "séries")}</strong>
                    {group.weeklyAverage > 0 ? ` · média ${group.weeklyAverage.toLocaleString("pt-BR")}` : ""}
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-ink" aria-hidden>
                  {group.sets > 0 ? (
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full ${below ? "bg-violet-soft" : "bg-acid"}`}
                      style={{ width: `${(group.sets / max) * 100}%` }}
                    />
                  ) : null}
                  {group.weeklyAverage > 0 ? (
                    <div
                      className="absolute -inset-y-1 w-0.5 rounded-full bg-paper"
                      style={{ left: `calc(${(group.weeklyAverage / max) * 100}% - 1px)` }}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        {hasAverage ? (
          <p className="flex items-center gap-2 text-xs text-stone">
            <span className="inline-block h-3 w-0.5 rounded-full bg-paper" aria-hidden />
            Média por semana nas 4 semanas anteriores
          </p>
        ) : null}
        {behind.length > 0 ? (
          <p className="rounded-xl bg-violet-soft/15 px-3 py-2.5 text-sm">
            <strong className="font-semibold text-violet-soft">{behind.map((group) => group.name).join(", ")}</strong>{" "}
            {behind.length === 1 ? "está" : "estão"} abaixo do seu ritmo das últimas semanas.
          </p>
        ) : null}
      </Card>
    </section>
  );
}

/** O mês atual lê o relógio: precisa de connection() e de <Suspense>. */
async function MonthReportLink() {
  await connection();
  return (
    <Link href={`/evolucao/mes/${monthKey(new Date())}`}>
      <Card className="flex items-center gap-4 hover:bg-ink-line/40">
        <CalendarDays className="size-7 shrink-0 text-violet-soft" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">Resumo do mês</span>
          <span className="block text-sm text-stone">Treinos, recordes e o que mais evoluiu, mês a mês</span>
        </span>
        <ChevronRight className="size-5 text-stone" aria-hidden />
      </Card>
    </Link>
  );
}
