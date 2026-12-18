import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { relativeDay } from "@/lib/dates";
import { getExercisesHistory } from "@/lib/data/history";
import { formatKg, plural } from "@/lib/utils";
import { HistoryTabs } from "../history-tabs";

export const metadata: Metadata = { title: "Histórico por exercício" };

export default function ExercisesHistoryPage() {
  return (
    <>
      <PageHeader eyebrow="Seus registros" title="Histórico" />
      <HistoryTabs active="exercicios" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-2" aria-hidden>
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="h-[4.5rem] animate-pulse rounded-2xl bg-ink-soft" />
            ))}
          </div>
        }
      >
        <ExerciseList />
      </Suspense>
    </>
  );
}

async function ExerciseList() {
  const exercises = await getExercisesHistory();
  const now = new Date();

  if (exercises.length === 0) {
    return (
      <Card className="py-10 text-center text-sm text-stone">
        Os exercícios aparecem aqui depois que você finalizar um treino com séries registradas.
      </Card>
    );
  }

  return (
    <section aria-label="Exercícios realizados" className="flex flex-col gap-3">
      <p className="text-sm text-stone">
        {plural(exercises.length, "exercício realizado", "exercícios realizados")}, do mais recente ao mais antigo.
      </p>
      <ul className="flex flex-col gap-2">
        {exercises.map((exercise) => (
          <li key={exercise.exerciseId}>
            <Link
              href={`/historico/exercicios/${exercise.exerciseId}`}
              className="flex items-center gap-3 rounded-2xl bg-ink-soft p-4 ring-1 ring-ink-line hover:bg-ink-line/40"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-words font-semibold">{exercise.name}</span>
                <span className="block text-sm text-stone">
                  {[
                    exercise.muscleGroup,
                    plural(exercise.sessionCount, "sessão", "sessões"),
                    `última ${relativeDay(exercise.lastPerformedAt, now)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {exercise.bestWeightKg > 0 ? (
                <span className="shrink-0 text-right">
                  <span className="block font-display text-xl leading-none">{formatKg(exercise.bestWeightKg)}</span>
                  <span className="block text-[11px] uppercase tracking-wider text-stone">recorde</span>
                </span>
              ) : null}
              <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
