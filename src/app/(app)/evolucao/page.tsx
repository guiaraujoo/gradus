import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronDown, ChevronRight, Scale } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { relativeDay } from "@/lib/dates";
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
