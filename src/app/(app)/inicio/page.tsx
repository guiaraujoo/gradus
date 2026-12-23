import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CalendarHeart, Check, Dumbbell, Flame, HeartPulse, Play, Plus, Target } from "lucide-react";
import { CardioIcon } from "@/components/cardio-icon";
import { LogoWordmark, Sparkle } from "@/components/logo";
import { SubmitButton } from "@/components/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WEEKDAY_LETTERS, WEEKDAY_NAMES, formatDuration, formatTime, monthStart, relativeDay } from "@/lib/dates";
import { getDashboard, type Activity, type Dashboard } from "@/lib/data/dashboard";
import type { WorkoutSummary } from "@/lib/data/workouts";
import { cn } from "@/lib/utils";
import { startSession } from "../sessoes/actions";

export const metadata: Metadata = { title: "Início" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const data = await getDashboard();

  return (
    <>
      <header className="flex flex-col gap-2">
        <LogoWordmark title="Gradus" className="mb-3 h-6 w-auto self-start text-paper" />
        <h1 className="font-display text-5xl uppercase leading-[0.9]">
          Fala,
          <br />
          <span className="text-acid">{data.firstName}.</span>
        </h1>
      </header>

      {data.activeSession ? <ActiveSessionBanner session={data.activeSession} /> : null}

      {!data.activeSession && data.daysSinceLastActivity !== null && data.daysSinceLastActivity >= 4 ? (
        <ComebackNudge days={data.daysSinceLastActivity} />
      ) : null}

      <WeekStrip week={data.week} sessionsThisWeek={data.stats.sessionsThisWeek} goal={data.goal} />

      {data.lastMonthReport ? <MonthReportBanner month={data.lastMonthReport} /> : null}

      <TodayWorkouts data={data} />

      <CardioShortcut />

      <Stats data={data} />

      <RecentActivity activities={data.activities} now={data.now} />
    </>
  );
}

// ---------------------------------------------------------------------------

function ActiveSessionBanner({ session }: { session: NonNullable<Dashboard["activeSession"]> }) {
  return (
    <Link
      href={`/sessoes/${session.id}`}
      className="flex items-center gap-4 rounded-2xl bg-acid p-4 text-ink hover:bg-acid-dark"
    >
      <span className="relative flex size-3 shrink-0" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink opacity-40" />
        <span className="relative inline-flex size-3 rounded-full bg-ink" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wider">Treino em andamento</span>
        <span className="line-clamp-2 break-words font-display text-2xl uppercase leading-tight">{session.workoutName}</span>
        <span className="block text-sm">Começou às {formatTime(session.startedAt)}</span>
      </span>
      <span className="flex items-center gap-1 font-semibold">
        Continuar <ArrowRight className="size-5" aria-hidden />
      </span>
    </Link>
  );
}

/** Lembrete gentil depois de alguns dias sem treinar. */
function ComebackNudge({ days }: { days: number }) {
  return (
    <p className="flex items-center gap-3 rounded-2xl bg-violet-soft/15 p-4 text-sm ring-1 ring-violet-soft/30">
      <CalendarHeart className="size-6 shrink-0 text-violet-soft" aria-hidden />
      <span>
        <strong className="font-semibold">Faz {days} dias sem treinar.</strong> Bora voltar? Um treino curto já conta.
      </span>
    </p>
  );
}

/** Na primeira semana do mês: o resumo do mês anterior. */
function MonthReportBanner({ month }: { month: string }) {
  const name = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).format(
    new Date(monthStart(month).getTime() + 86_400_000),
  );
  return (
    <Link
      href={`/evolucao/mes/${month}`}
      className="flex items-center gap-4 rounded-2xl bg-violet-soft p-4 text-ink hover:opacity-90"
    >
      <Sparkle className="size-7 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wider">Resumo do mês</span>
        <span className="block font-display text-2xl uppercase leading-tight">Seu {name} está pronto</span>
      </span>
      <ArrowRight className="size-5 shrink-0" aria-hidden />
    </Link>
  );
}

function GoalProgress({ goal }: { goal: NonNullable<Dashboard["goal"]> }) {
  const percent = Math.min(100, (goal.doneThisWeek / goal.days) * 100);
  const missing = goal.days - goal.doneThisWeek;
  return (
    <div className="flex flex-col gap-2" data-testid="meta-semanal">
      <div
        className="h-2 overflow-hidden rounded-full bg-ink-soft ring-1 ring-ink-line"
        role="progressbar"
        aria-label="Meta da semana"
        aria-valuemin={0}
        aria-valuemax={goal.days}
        aria-valuenow={Math.min(goal.doneThisWeek, goal.days)}
      >
        <div className="h-full rounded-full bg-acid" style={{ width: `${percent}%` }} />
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {goal.met ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-acid">
            <Target className="size-4" aria-hidden />
            Meta da semana batida!
          </span>
        ) : (
          <span className="text-stone">
            Faltam <strong className="font-semibold text-paper">{missing}</strong> {missing === 1 ? "dia" : "dias"} para a meta
          </span>
        )}
        {goal.streakWeeks >= 2 || (goal.met && goal.streakWeeks >= 1) ? (
          <span className="inline-flex items-center gap-1 text-stone">
            <Flame className="size-4 text-violet-soft" aria-hidden />
            {goal.streakWeeks} {goal.streakWeeks === 1 ? "semana" : "semanas seguidas"}
          </span>
        ) : null}
      </p>
    </div>
  );
}

function WeekStrip({
  week,
  sessionsThisWeek,
  goal,
}: {
  week: Dashboard["week"];
  sessionsThisWeek: number;
  goal: Dashboard["goal"];
}) {
  const trained = new Set(week.trainedDays);
  const activeDays = week.days.filter((day) => trained.has(day)).length;

  return (
    <section aria-labelledby="semana-titulo" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="semana-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Esta semana
        </h2>
        {goal ? (
          <p className="text-sm text-stone">
            <strong className="font-semibold text-paper">
              {goal.doneThisWeek} de {goal.days}
            </strong>{" "}
            dias · {sessionsThisWeek} {sessionsThisWeek === 1 ? "treino" : "treinos"}
          </p>
        ) : (
          <p className="text-sm text-stone">
            {activeDays} {activeDays === 1 ? "dia ativo" : "dias ativos"} · {sessionsThisWeek}{" "}
            {sessionsThisWeek === 1 ? "treino" : "treinos"}
          </p>
        )}
      </div>
      <ol className="grid grid-cols-7 gap-2">
        {week.days.map((day, index) => {
          const done = trained.has(day);
          const isToday = day === week.todayKey;
          const isFuture = day > week.todayKey;
          return (
            <li
              key={day}
              aria-label={`${WEEKDAY_NAMES[index]}${isToday ? " (hoje)" : ""}: ${done ? "treinou" : isFuture ? "ainda não chegou" : "sem treino"}`}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl text-xs font-semibold",
                done ? "bg-acid text-ink" : "bg-ink-soft text-stone ring-1 ring-ink-line",
                isToday && !done && "ring-2 ring-paper text-paper",
                isFuture && "opacity-50",
              )}
            >
              <span aria-hidden>{WEEKDAY_LETTERS[index]}</span>
              <span aria-hidden className="flex h-4 items-center">
                {done ? <Check className="size-4" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-current opacity-50" />}
              </span>
            </li>
          );
        })}
      </ol>
      {goal ? (
        <GoalProgress goal={goal} />
      ) : (
        <Link href="/perfil#meta" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-acid">
          <Target className="size-4" aria-hidden />
          Definir meta semanal
        </Link>
      )}
    </section>
  );
}

function TodayWorkouts({ data }: { data: Dashboard }) {
  if (data.workouts.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-8 text-center">
        <Dumbbell className="size-10 text-acid" aria-hidden />
        <p className="font-display text-2xl uppercase">Monte seu primeiro treino</p>
        <p className="text-stone">Crie um treino e adicione os exercícios para começar a registrar.</p>
        <Link href="/treinos/novo" className={cn(buttonVariants(), "mt-2 w-full")}>
          <Plus className="size-5" aria-hidden />
          Novo treino
        </Link>
      </Card>
    );
  }

  const suggested = data.workouts.find((workout) => workout.id === data.suggestedWorkoutId) ?? data.workouts[0];
  const others = data.workouts.filter((workout) => workout.id !== suggested.id);
  const blocked = data.activeSession !== null;

  return (
    <section aria-labelledby="hoje-titulo" className="flex flex-col gap-3">
      <h2 id="hoje-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Treino de hoje
      </h2>

      <div className="relative">
        <Sparkle className="absolute top-5 right-5 size-6 text-night" />
        <div className="flex flex-col gap-4 rounded-3xl bg-acid p-5 text-ink">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink/70">Próximo da sequência</span>
            <Link
              href={`/treinos/${suggested.id}`}
              className="line-clamp-2 break-words pr-12 font-display text-4xl uppercase leading-none hover:underline"
            >
              {suggested.name}
            </Link>
            <WorkoutMeta workout={suggested} className="text-ink/75" />
          </div>
          <StartButton workout={suggested} blocked={blocked} primary />
        </div>
      </div>

      {others.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Outros treinos">
          {others.map((workout) => (
            <li key={workout.id}>
              <Card className="flex items-center gap-3 p-4">
                <Link href={`/treinos/${workout.id}`} className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-display text-xl uppercase leading-tight">{workout.name}</span>
                  <WorkoutMeta workout={workout} />
                </Link>
                <StartButton workout={workout} blocked={blocked} />
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Atalho para registrar cardio (F12). */
function CardioShortcut() {
  return (
    <Link
      href="/cardio/novo"
      className="flex items-center gap-3 rounded-2xl bg-ink-soft p-4 ring-1 ring-ink-line hover:bg-ink-line/40"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet/25">
        <HeartPulse className="size-5 text-violet-soft" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl uppercase leading-tight">Registrar cardio</span>
        <span className="block text-sm text-stone">Esteira, bike, corrida, elíptico...</span>
      </span>
      <Plus className="size-5 shrink-0 text-violet-soft" aria-hidden />
    </Link>
  );
}

function WorkoutMeta({ workout, className = "text-stone" }: { workout: WorkoutSummary; className?: string }) {
  const parts = [
    workout.exerciseCount === 0
      ? "Sem exercícios"
      : `${workout.exerciseCount} ${workout.exerciseCount === 1 ? "exercício" : "exercícios"}`,
    workout.muscleGroups.slice(0, 3).join(", "),
  ].filter(Boolean);
  return <span className={cn("block text-sm", className)}>{parts.join(" · ")}</span>;
}

function StartButton({ workout, blocked, primary }: { workout: WorkoutSummary; blocked: boolean; primary?: boolean }) {
  return (
    <form action={startSession.bind(null, workout.id)} className={primary ? "w-full" : undefined}>
      <SubmitButton
        variant={primary ? "ink" : "secondary"}
        size={primary ? "md" : "sm"}
        className={primary ? "w-full" : undefined}
        disabled={blocked}
        pendingLabel="Iniciando…"
        aria-label={primary ? undefined : `Iniciar ${workout.name}`}
      >
        <Play className="size-4" aria-hidden fill="currentColor" />
        {primary ? "Iniciar treino" : "Iniciar"}
      </SubmitButton>
    </form>
  );
}

function Stats({ data }: { data: Dashboard }) {
  const { stats, now } = data;
  const delta = stats.bodyWeightDeltaKg;

  const tiles: { label: string; value: string; detail: string; href?: string; linkLabel?: string }[] = [
    {
      label: "Volume na semana",
      value: stats.volumeThisWeekKg > 0 ? `${new Intl.NumberFormat("pt-BR").format(stats.volumeThisWeekKg)} kg` : "—",
      detail: "carga × repetições",
    },
    {
      label: "Treinos no total",
      value: String(stats.totalSessions),
      detail: stats.lastSessionAt ? `último ${relativeDay(stats.lastSessionAt, now)}` : "nenhum ainda",
    },
    {
      label: "Peso corporal",
      href: "/evolucao/peso",
      linkLabel: stats.bodyWeightKg !== null ? "Registrar pesagem" : "Registrar peso",
      value:
        stats.bodyWeightKg !== null
          ? `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(stats.bodyWeightKg)} kg`
          : "—",
      detail:
        delta === null
          ? stats.bodyWeightKg === null
            ? "sem registros"
            : "primeira pesagem"
          : delta === 0
            ? "igual à pesagem anterior"
            : `${delta > 0 ? "+" : "−"}${new Intl.NumberFormat("pt-BR").format(Math.abs(delta))} kg vs. anterior`,
    },
  ];

  return (
    <section aria-labelledby="indicadores-titulo" className="flex flex-col gap-3">
      <h2 id="indicadores-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
        Indicadores
      </h2>
      <dl className="grid grid-cols-2 gap-3">
        {tiles.map((tile, index) => (
          <Card key={tile.label} className={cn("flex flex-col gap-1 p-4", index === 0 && "col-span-2")}>
            <dt className="text-xs font-medium text-stone">{tile.label}</dt>
            <dd className="font-display text-4xl leading-none">{tile.value}</dd>
            <dd className="text-xs text-stone">{tile.detail}</dd>
            {tile.href ? (
              <dd>
                <Link href={tile.href} className="hit-area inline-flex items-center gap-1 text-xs font-semibold text-acid hover:underline">
                  {tile.linkLabel}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </dd>
            ) : null}
          </Card>
        ))}
      </dl>
    </section>
  );
}

function RecentActivity({ activities, now }: { activities: Activity[]; now: Date }) {
  return (
    <section aria-labelledby="atividades-titulo" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="atividades-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Atividades recentes
        </h2>
        <Link href="/historico" className="hit-area inline-flex items-center gap-1 text-sm font-semibold text-acid hover:underline">
          Ver histórico
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      {activities.length === 0 ? (
        <Card className="py-6 text-center text-stone">Seus treinos e cardios aparecem aqui.</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {activities.map((activity) => {
            const detail =
              activity.kind === "treino"
                ? [
                    activity.finishedAt ? formatDuration(activity.startedAt, activity.finishedAt) : null,
                    `${activity.sets} ${activity.sets === 1 ? "série" : "séries"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : `${new Intl.NumberFormat("pt-BR").format(activity.durationMinutes)} min`;
            const content = (
              <>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink-line">
                  {activity.kind === "treino" ? (
                    <Dumbbell className="size-5 text-acid" aria-hidden />
                  ) : (
                    <CardioIcon modality={activity.modality} className="size-5 text-violet-soft" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-semibold">{activity.title}</span>
                  <span className="block text-sm text-stone">{detail}</span>
                </span>
                <span className="shrink-0 text-sm text-stone">{relativeDay(activity.startedAt, now)}</span>
              </>
            );
            return (
              <li key={`${activity.kind}-${activity.id}`}>
                <Link
                  href={activity.kind === "treino" ? `/sessoes/${activity.id}` : `/cardio/${activity.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
                >
                  {content}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="h-24 w-2/3 animate-pulse rounded-xl bg-ink-soft" />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-ink-soft" />
        ))}
      </div>
      <Card className="h-40 animate-pulse" />
      <Card className="h-28 animate-pulse" />
    </div>
  );
}
