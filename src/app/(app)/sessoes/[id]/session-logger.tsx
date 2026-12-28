"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, CloudOff, Copy, Equal, History, Loader2, Minus, MoreHorizontal, Plus, RotateCcw, RotateCw, Sparkles } from "lucide-react";
import { ConfirmAction } from "@/components/confirm-action";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { PreviousPerformance, SessionExercise } from "@/lib/data/sessions";
import type { LoadSuggestion } from "@/lib/load-suggestion";
import { ExercisePhoto } from "./exercise-photo";
import { OfflinePill, SessionDock, useRestTimer } from "./session-dock";
import { SkipExerciseButton } from "./skip-exercise-button";
import { cn, formatKg, randomId } from "@/lib/utils";
import {
  deleteSessionSet,
  discardSession,
  finishSession,
  refreshAfterSetChanges,
  restoreSessionExercise,
  saveSessionSet,
  skipSessionExercise,
  type SetResult,
} from "../actions";

/** Série na tela. reps null = rascunho, ainda não enviado. */
type LocalSet = {
  id: string;
  exerciseId: string;
  setNumber: number;
  reps: number | null;
  weightKg: number | null;
  notes: string | null;
  /** Repetições que ainda sairiam (esforço). Pode faltar em filas antigas do aparelho. */
  repsInReserve?: number | null;
};

type LocalExercise = Omit<SessionExercise, "sets"> & { sets: LocalSet[] };

type PendingOp = ({ kind: "save"; set: LocalSet } | { kind: "delete" }) & { version: number };

type SyncStatus = "saved" | "saving" | "offline";

const storageKey = (sessionId: string) => `gradus:sessao:${sessionId}`;

type Props = {
  sessionId: string;
  inProgress: boolean;
  startedAt: string;
  exercises: SessionExercise[];
  /** Link para adicionar exercícios sem sair do treino (só com treino em andamento). */
  addExerciseHref?: string;
  /** Exercícios do treino tirados só de hoje. */
  skipped?: { exerciseId: string; name: string }[];
};

/**
 * Registro de séries (F04).
 *
 * Cada alteração aparece na hora e entra numa fila guardada no aparelho
 * (localStorage). A fila é enviada ao servidor em seguida; se a internet da
 * academia cair, nada se perde: ela é reenviada quando a conexão voltar,
 * inclusive depois de recarregar a página.
 */
export function SessionLogger({
  sessionId,
  inProgress,
  startedAt,
  exercises: initialExercises,
  addExerciseHref,
  skipped = [],
}: Props) {
  const [exercises, setExercises] = useState<LocalExercise[]>(initialExercises);
  const [status, setStatus] = useState<SyncStatus>("saved");
  const [pendingCount, setPendingCount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [restoreKey, setRestoreKey] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  /** Exercício em que você está agora: os outros já concluídos ficam recolhidos. */
  const [activeId, setActiveId] = useState<string | null>(null);
  /** Concluídos que você abriu de novo para conferir ou corrigir. */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const rest = useRestTimer(sessionId);

  const pending = useRef<Record<string, PendingOp>>({});
  const version = useRef(0);
  const flushing = useRef<Promise<boolean> | null>(null);
  const nextNumber = useRef<Record<string, number>>({});
  const restored = useRef(false);

  const persist = useCallback(() => {
    const count = Object.keys(pending.current).length;
    setPendingCount(count);
    try {
      if (count === 0) localStorage.removeItem(storageKey(sessionId));
      else localStorage.setItem(storageKey(sessionId), JSON.stringify(pending.current));
    } catch {
      // Armazenamento indisponível (modo privado): a fila fica só na memória
    }
  }, [sessionId]);

  const flush = useCallback((): Promise<boolean> => {
    // Já está enviando: o laço abaixo também pega o que entrar na fila agora
    if (flushing.current) return flushing.current;

    const run = async () => {
      if (Object.keys(pending.current).length === 0) {
        setStatus("saved");
        return true;
      }
      setStatus("saving");
      let changed = false;
      try {
        while (Object.keys(pending.current).length > 0) {
          // Exclusões primeiro
          const entries = Object.entries(pending.current).sort(
            ([, a], [, b]) => Number(b.kind === "delete") - Number(a.kind === "delete"),
          );
          for (const [id, op] of entries) {
            if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("offline");
            const result: SetResult =
              op.kind === "delete"
                ? await deleteSessionSet(id)
                : await saveSessionSet({
                    id,
                    sessionId,
                    exerciseId: op.set.exerciseId,
                    setNumber: op.set.setNumber,
                    reps: op.set.reps ?? 0,
                    weightKg: op.set.weightKg ?? 0,
                    notes: op.set.notes,
                    repsInReserve: op.set.repsInReserve ?? null,
                  });

            // Só tira da fila se não houve nova alteração enquanto enviava
            if (pending.current[id]?.version === op.version) delete pending.current[id];
            persist();
            changed = true;
            setErrors((current) => {
              const next = { ...current };
              if (result.ok) delete next[id];
              else next[id] = result.error;
              return next;
            });
          }

          // Treino já finalizado: atualiza dashboard e histórico
          if (changed && !inProgress && Object.keys(pending.current).length === 0) {
            changed = false;
            await refreshAfterSetChanges();
          }
        }
        setStatus("saved");
        return true;
      } catch {
        setStatus("offline");
        return false;
      }
    };

    flushing.current = run().finally(() => {
      flushing.current = null;
    });
    return flushing.current;
  }, [inProgress, persist, sessionId]);

  const enqueue = useCallback(
    (id: string, op: { kind: "save"; set: LocalSet } | { kind: "delete" }) => {
      version.current += 1;
      pending.current[id] = { ...op, version: version.current };
      persist();
      void flush();
    },
    [flush, persist],
  );

  // Ao abrir: aplica o que ficou pendente no aparelho e tenta enviar
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;

    const numbers: Record<string, number> = {};
    let stored: Record<string, PendingOp> = {};
    try {
      stored = JSON.parse(localStorage.getItem(storageKey(sessionId)) ?? "{}") as Record<string, PendingOp>;
    } catch {
      stored = {};
    }

    pending.current = stored;
    version.current = Math.max(0, ...Object.values(stored).map((op) => op.version));

    const ops = Object.entries(stored);
    const merged = initialExercises.map((exercise) => {
      let sets: LocalSet[] = exercise.sets.filter((set) => stored[set.id]?.kind !== "delete");
      for (const [id, op] of ops) {
        if (op.kind !== "save" || op.set.exerciseId !== exercise.exerciseId) continue;
        sets = [...sets.filter((set) => set.id !== id), op.set];
      }
      sets.sort((a, b) => a.setNumber - b.setNumber);
      numbers[exercise.exerciseId] = Math.max(0, ...sets.map((set) => set.setNumber));
      return { ...exercise, sets };
    });

    // Números já usados (mesmo de séries excluídas) não são reaproveitados
    for (const op of Object.values(stored)) {
      if (op.kind === "save") {
        numbers[op.set.exerciseId] = Math.max(numbers[op.set.exerciseId] ?? 0, op.set.setNumber);
      }
    }
    nextNumber.current = numbers;

    if (ops.length > 0) {
      // Sincroniza com um sistema externo (localStorage), só uma vez ao abrir
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExercises(merged);
      setRestoreKey((key) => key + 1);
    }
    persist();
    void flush();
  }, [flush, initialExercises, persist, sessionId]);

  // Reenvia quando a conexão volta, e tenta de novo de tempos em tempos
  useEffect(() => {
    const retry = () => void flush();
    window.addEventListener("online", retry);
    const timer = status === "offline" ? window.setInterval(retry, 15_000) : undefined;
    return () => {
      window.removeEventListener("online", retry);
      if (timer) window.clearInterval(timer);
    };
  }, [flush, status]);

  // Avisa antes de sair da página com séries ainda não enviadas
  useEffect(() => {
    if (pendingCount === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pendingCount]);

  function updateSets(exerciseId: string, change: (sets: LocalSet[]) => LocalSet[]) {
    setExercises((current) =>
      current.map((exercise) =>
        exercise.exerciseId === exerciseId ? { ...exercise, sets: change(exercise.sets) } : exercise,
      ),
    );
  }

  function takeNumber(exerciseId: string) {
    const number = (nextNumber.current[exerciseId] ?? 0) + 1;
    nextNumber.current[exerciseId] = number;
    return number;
  }

  function addSet(exercise: LocalExercise, copyFrom?: LocalSet) {
    // Copia a série escolhida ou a última; na primeira, parte do que foi
    // feito da última vez (F11), com a carga sugerida, e, sem histórico, da
    // meta do treino
    const last = copyFrom ?? exercise.sets.at(-1);
    const previous = exercise.previous?.sets[0];
    const suggested = inProgress && exercise.suggestion?.kind === "up" ? exercise.suggestion : null;
    const set: LocalSet = {
      id: randomId(),
      exerciseId: exercise.exerciseId,
      setNumber: takeNumber(exercise.exerciseId),
      reps: last ? last.reps : suggested ? firstNumber(exercise.targetReps) : (previous?.reps ?? firstNumber(exercise.targetReps)),
      weightKg: last ? last.weightKg : (suggested?.weightKg ?? previous?.weightKg ?? null),
      notes: null,
      repsInReserve: null,
    };
    updateSets(exercise.exerciseId, (sets) => [...sets, set]);
    if (set.reps !== null) enqueue(set.id, { kind: "save", set });
    if (!copyFrom) setFocusId(set.id);
    setActiveId(exercise.exerciseId);
    // Nova série registrada: começa o descanso
    if (inProgress && set.reps !== null) rest.start();
  }

  function goToNext(current: LocalExercise) {
    const index = exercises.findIndex((item) => item.exerciseId === current.exerciseId);
    const next = [...exercises.slice(index + 1), ...exercises.slice(0, index)].find((item) => !isDone(item));
    setExpanded((value) => {
      const copy = new Set(value);
      copy.delete(current.exerciseId);
      return copy;
    });
    setActiveId(next?.exerciseId ?? null);
    if (next) {
      // Espera o cartão atual recolher antes de rolar até o próximo
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document.getElementById(`cartao-${next.exerciseId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
        ),
      );
    }
  }

  function toggleExpanded(exerciseId: string) {
    setExpanded((value) => {
      const copy = new Set(value);
      if (copy.has(exerciseId)) copy.delete(exerciseId);
      else copy.add(exerciseId);
      return copy;
    });
  }

  function changeSet(set: LocalSet) {
    setActiveId(set.exerciseId);
    // Rascunho (primeira série sem histórico) salvo agora: começa o descanso
    const before = exercises.find((item) => item.exerciseId === set.exerciseId)?.sets.find((item) => item.id === set.id);
    if (inProgress && before?.reps === null && set.reps !== null) rest.start();
    updateSets(set.exerciseId, (sets) => sets.map((item) => (item.id === set.id ? set : item)));
    if (set.reps !== null) enqueue(set.id, { kind: "save", set });
  }

  function removeSet(set: LocalSet) {
    updateSets(set.exerciseId, (sets) => sets.filter((item) => item.id !== set.id));
    setErrors((current) => {
      const next = { ...current };
      delete next[set.id];
      return next;
    });
    if (set.reps === null && !pending.current[set.id]) return; // rascunho nunca enviado
    enqueue(set.id, { kind: "delete" });
  }

  /**
   * Tira o exercício só de hoje. Descarta do aparelho as séries dele ainda
   * não enviadas (senão elas voltariam) e espera o envio em andamento acabar.
   * A página recarrega sem o exercício. Devolve a mensagem de erro, se houver.
   */
  async function skipExercise(exercise: LocalExercise) {
    for (const [id, op] of Object.entries(pending.current)) {
      if (op.kind === "save" && op.set.exerciseId === exercise.exerciseId) delete pending.current[id];
    }
    persist();
    if (flushing.current) await flushing.current;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return "Sem conexão. Tente de novo quando a internet voltar.";
    try {
      const result = await skipSessionExercise(sessionId, exercise.exerciseId);
      return result.ok ? null : result.error;
    } catch {
      return "Sem conexão. Tente de novo quando a internet voltar.";
    }
  }

  const [restoring, setRestoring] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  async function restoreExercise(exerciseId: string) {
    setRestoring(exerciseId);
    setRestoreError(null);
    try {
      const result = await restoreSessionExercise(sessionId, exerciseId);
      if (!result.ok) setRestoreError(result.error);
    } catch {
      setRestoreError("Sem conexão. Tente de novo quando a internet voltar.");
    }
    setRestoring(null);
  }

  async function finish() {
    setFinishError(null);
    rest.skip();
    const synced = await flush();
    if (!synced || Object.keys(pending.current).length > 0) {
      setFinishError("Ainda há séries sem salvar. Verifique a conexão e tente de novo.");
      return;
    }
    await finishSession(sessionId);
  }

  async function discard() {
    pending.current = {};
    persist();
    await discardSession(sessionId);
  }

  // Fim do descanso (ou "Pular") com o exercício já concluído: vai para o próximo
  const wasResting = useRef(false);
  const resting = rest.remaining !== null;
  useEffect(() => {
    if (wasResting.current && !resting) {
      const current = exercises.find((item) => item.exerciseId === activeId);
      // Reage ao relógio do descanso, um sistema externo
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (current && isDone(current)) goToNext(current);
    }
    wasResting.current = resting;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resting]);

  const loggedSets = exercises.flatMap((exercise) => exercise.sets).filter((set) => set.reps !== null);
  const doneCount = exercises.filter(isDone).length;
  const pendingText = `${pendingCount} ${pendingCount === 1 ? "alteração pendente" : "alterações pendentes"}`;

  return (
    <>
      <SyncBadge status={status} pendingText={pendingText} floating={!inProgress} onRetry={() => void flush()} />

      {!inProgress ? (
        <p className="text-sm text-stone">
          Você pode corrigir os valores registrados. As alterações valem para o histórico e os indicadores.
        </p>
      ) : null}

      {exercises.length === 0 ? (
        <Card className="text-center text-stone">
          Este treino não tem exercícios cadastrados. Adicione exercícios ao treino para registrar séries.
        </Card>
      ) : (
        <ol className="flex flex-col gap-4">
          {exercises.map((exercise, index) => (
            <li key={exercise.exerciseId} id={`cartao-${exercise.exerciseId}`} className="scroll-mt-6">
              <ExerciseCard
                collapsed={
                  inProgress && isDone(exercise) && exercise.exerciseId !== activeId && !expanded.has(exercise.exerciseId)
                }
                showNext={inProgress && isDone(exercise) && exercise.exerciseId === activeId && doneCount < exercises.length}
                onToggle={() => toggleExpanded(exercise.exerciseId)}
                onNext={() => goToNext(exercise)}
                index={index}
                inProgress={inProgress}
                markOutside={exercises.some((item) => item.inWorkout)}
                exercise={exercise}
                restoreKey={restoreKey}
                errors={errors}
                focusId={focusId}
                onAdd={() => addSet(exercise)}
                onDuplicate={(set) => addSet(exercise, set)}
                onChange={changeSet}
                onRemove={removeSet}
                onSkip={inProgress ? () => skipExercise(exercise) : undefined}
              />
            </li>
          ))}
        </ol>
      )}

      {inProgress && skipped.length > 0 ? (
        <section aria-labelledby="fora-de-hoje" className="flex flex-col gap-2">
          <h2 id="fora-de-hoje" className="text-sm font-semibold uppercase tracking-wider text-stone">
            Fora do treino de hoje
          </h2>
          <ul className="flex flex-col gap-2">
            {skipped.map((item) => (
              <li
                key={item.exerciseId}
                className="flex items-center gap-3 rounded-2xl bg-ink-soft/60 px-4 py-2.5 ring-1 ring-ink-line"
              >
                <span className="min-w-0 flex-1 truncate text-stone line-through decoration-stone/60">{item.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  disabled={restoring !== null}
                  onClick={() => void restoreExercise(item.exerciseId)}
                >
                  <RotateCcw className="size-4" aria-hidden />
                  {restoring === item.exerciseId ? "Voltando…" : "Trazer de volta"}
                </Button>
              </li>
            ))}
          </ul>
          {restoreError ? (
            <p role="alert" className="text-sm text-danger">
              {restoreError}
            </p>
          ) : null}
        </section>
      ) : null}

      {inProgress && addExerciseHref ? (
        <Card className="flex items-center gap-3 border border-dashed border-ink-line bg-transparent p-4 ring-0">
          <p className="min-w-0 flex-1 text-sm text-stone">Esqueceu ou fez algum exercício a mais?</p>
          <Link href={addExerciseHref} className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "shrink-0")}>
            <Plus className="size-4" aria-hidden />
            Adicionar exercício
          </Link>
        </Card>
      ) : null}

      {inProgress ? (
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-stone" aria-live="polite">
            {loggedSets.length === 0
              ? "Nenhuma série registrada ainda."
              : `${loggedSets.length} ${loggedSets.length === 1 ? "série registrada" : "séries registradas"} · ${formatKg(volumeOf(loggedSets))} de volume`}
          </p>
          <ConfirmAction
            action={discard}
            label="Descartar sessão"
            confirmLabel="Sim, descartar"
            confirmMessage="Descartar esta sessão? As séries registradas nela serão apagadas e ela não vai aparecer no histórico."
          />
          {/* Espaço para a barra fixa não cobrir o fim da página */}
          <div aria-hidden className={rest.remaining !== null || rest.justEnded ? "h-36" : "h-20"} />
          <SessionDock
            startedAt={startedAt}
            doneExercises={doneCount}
            totalExercises={exercises.length}
            rest={rest}
            finishError={finishError}
            onFinish={finish}
            offline={status === "offline" ? <OfflinePill text={pendingText} onRetry={() => void flush()} /> : null}
          />
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------

function SyncBadge({
  status,
  pendingText,
  floating,
  onRetry,
}: {
  status: SyncStatus;
  pendingText: string;
  /** Aviso fixo na tela; no treino em andamento ele fica na barra do treino. */
  floating: boolean;
  onRetry: () => void;
}) {
  return (
    <>
      <p className="-mt-3 flex items-center gap-2 text-xs font-semibold" aria-live="polite">
        {status === "offline" ? (
          <span className="inline-flex items-center gap-1.5 text-danger">
            <CloudOff className="size-3.5" aria-hidden />
            Sem conexão · {pendingText}
          </span>
        ) : status === "saving" ? (
          <span className="inline-flex items-center gap-1.5 text-stone">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Salvando…
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-acid">
            <Check className="size-3.5" aria-hidden />
            Tudo salvo
          </span>
        )}
      </p>

      {/* Sem conexão: aviso fixo acima do menu, visível em qualquer ponto da tela */}
      {status === "offline" && floating ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <button
            type="button"
            onClick={onRetry}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-danger px-4 py-2.5 text-sm font-semibold text-ink shadow-lg"
          >
            <CloudOff className="size-4" aria-hidden />
            Sem conexão · {pendingText}
            <RotateCw className="size-4" aria-hidden />
            <span className="sr-only">Tentar de novo</span>
          </button>
        </div>
      ) : null}
    </>
  );
}

type ExerciseCardProps = {
  /** Concluído e fora de foco: vira uma linha só. */
  collapsed: boolean;
  /** Mostra o botão para ir ao próximo exercício. */
  showNext: boolean;
  onToggle: () => void;
  onNext: () => void;
  index: number;
  inProgress: boolean;
  /** Marca exercícios que não estão no treino (só faz sentido se algum está). */
  markOutside: boolean;
  exercise: LocalExercise;
  restoreKey: number;
  errors: Record<string, string>;
  focusId: string | null;
  onAdd: () => void;
  onDuplicate: (set: LocalSet) => void;
  onChange: (set: LocalSet) => void;
  onRemove: (set: LocalSet) => void;
  /** Tira o exercício só de hoje (treino em andamento). Devolve o erro, se houver. */
  onSkip?: () => Promise<string | null>;
};

function ExerciseCard({
  collapsed,
  showNext,
  onToggle,
  onNext,
  index,
  inProgress,
  markOutside,
  exercise,
  restoreKey,
  errors,
  focusId,
  onAdd,
  onDuplicate,
  onChange,
  onRemove,
  onSkip,
}: ExerciseCardProps) {
  const done = exercise.sets.filter((set) => set.reps !== null);
  const complete = exercise.targetSets !== null && done.length >= exercise.targetSets;
  const titleId = `exercicio-${exercise.exerciseId}`;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={false}
        className="flex w-full items-center gap-3 rounded-2xl bg-ink-soft/60 px-4 py-3 text-left ring-1 ring-ink-line hover:bg-ink-soft"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-acid text-ink" aria-hidden>
          <Check className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{exercise.name}</span>
          <span className="block text-xs text-stone">
            {done.length} {done.length === 1 ? "série" : "séries"} · {formatKg(volumeOf(done))}
            <span className="sr-only"> · concluído. Toque para abrir.</span>
          </span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-stone" aria-hidden />
      </button>
    );
  }

  return (
    <Card className={cn("flex flex-col gap-4 p-4", complete && "ring-acid/70")} aria-labelledby={titleId}>
      <div className="flex items-start gap-3">
        {exercise.imagePath ? (
          <div className="relative shrink-0">
            <ExercisePhoto path={exercise.imagePath} name={exercise.name} className="size-20 rounded-2xl" />
            <span
              className={cn(
                "absolute -top-1.5 -left-1.5 flex size-7 items-center justify-center rounded-full font-display text-sm leading-none ring-2 ring-ink-soft",
                complete ? "bg-acid text-ink" : "bg-ink text-acid",
              )}
              aria-hidden
            >
              {complete ? <Check className="size-4" /> : String(index + 1).padStart(2, "0")}
            </span>
          </div>
        ) : (
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full font-display text-lg leading-none",
              complete ? "bg-acid text-ink" : "bg-ink text-acid",
            )}
            aria-hidden
          >
            {complete ? <Check className="size-5" /> : String(index + 1).padStart(2, "0")}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="font-semibold leading-tight">
            {exercise.name}
          </h3>
          <p className="text-sm text-stone">
            {[
              exercise.muscleGroup,
              exercise.inWorkout
                ? `Meta ${exercise.targetSets ?? "–"} × ${exercise.targetReps ?? "–"}`
                : markOutside
                  ? "Fora do treino"
                  : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {exercise.targetSets !== null ? (
          <span className={cn("shrink-0 text-sm font-semibold", complete ? "text-acid" : "text-stone")}>
            {done.length}/{exercise.targetSets}
            <span className="sr-only"> séries feitas</span>
          </span>
        ) : null}
        {onSkip ? <SkipExerciseButton exerciseName={exercise.name} setCount={done.length} onConfirm={onSkip} /> : null}
      </div>

      <PreviousSummary
        exerciseId={exercise.exerciseId}
        previous={exercise.previous}
        suggestion={inProgress ? exercise.suggestion : null}
        inProgress={inProgress}
      />

      {exercise.sets.length > 0 ? (
        <div className="flex flex-col gap-2" role="group" aria-label={`Séries de ${exercise.name}`}>
          <div className="grid grid-cols-[1.25rem_1fr_1fr_2.25rem] gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <span className="text-center">Nº</span>
            <span className="text-center">Kg</span>
            <span className="text-center">Reps</span>
          </div>
          {exercise.sets.map((set, position) => (
            <SetRow
              key={`${set.id}:${restoreKey}`}
              set={set}
              position={position + 1}
              exerciseName={exercise.name}
              error={errors[set.id]}
              autoFocus={focusId === set.id}
              onChange={onChange}
              onDuplicate={() => onDuplicate(set)}
              onRemove={() => onRemove(set)}
            />
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="button" variant="secondary" size="sm" className="flex-1" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          Adicionar série
        </Button>
        {done.length > 0 ? <span className="text-xs text-stone">{formatKg(volumeOf(done))}</span> : null}
      </div>

      {showNext ? (
        <Button type="button" className="w-full" onClick={onNext}>
          Próximo exercício
          <ArrowDown className="size-4" aria-hidden />
        </Button>
      ) : null}
    </Card>
  );
}

/** Resumo da última execução do exercício, em qualquer treino (F11). */
function PreviousSummary({
  exerciseId,
  previous,
  suggestion,
  inProgress,
}: {
  exerciseId: string;
  previous: PreviousPerformance | null;
  suggestion: LoadSuggestion | null;
  inProgress: boolean;
}) {
  if (!previous) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-ink px-3 py-2.5 text-xs text-stone">
        <Sparkles className="size-3.5 shrink-0 text-violet-soft" aria-hidden />
        {inProgress
          ? "Primeira vez: ainda não há registros anteriores deste exercício."
          : "Não há registros anteriores a esta sessão."}
      </p>
    );
  }

  const title = inProgress ? "Última vez" : "Vez anterior";
  return (
    <section aria-label={`${title}: ${previous.whenLabel}`} className="flex flex-col gap-2 rounded-xl bg-ink p-3">
      <div className="flex items-center gap-2 text-xs">
        <History className="size-3.5 shrink-0 text-violet-soft" aria-hidden />
        <span className="min-w-0 flex-1 text-stone">
          <span className="font-semibold uppercase tracking-wider text-violet-soft">{title}</span>
          {" · "}
          {previous.whenLabel} · {previous.workoutName}
        </span>
        <Link
          href={`/historico/exercicios/${exerciseId}`}
          className="hit-area shrink-0 font-semibold text-paper underline-offset-2 hover:underline"
        >
          Histórico
        </Link>
      </div>
      <ol className="flex flex-wrap gap-1.5">
        {previous.sets.map((set, index) => (
          <li
            key={index}
            className="rounded-lg bg-ink-soft px-2 py-1 text-sm font-semibold ring-1 ring-ink-line"
          >
            <span className="sr-only">Série {index + 1}: </span>
            {formatKg(set.weightKg)} × {set.reps}
            {set.repsInReserve !== null ? (
              <span className="ml-1 text-xs font-medium text-stone" title="Repetições que ainda sairiam">
                <span aria-hidden>· </span>
                <span className="sr-only">, </span>
                {effortShort(set.repsInReserve)}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {previous.sets.some((set) => set.notes) ? (
        <ul className="flex flex-col gap-0.5 text-xs text-stone">
          {previous.sets.map((set, index) =>
            set.notes ? (
              <li key={index}>
                Série {index + 1}: “{set.notes}”
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {suggestion ? <SuggestionLine suggestion={suggestion} /> : null}
    </section>
  );
}

/** Subir ou manter a carga hoje, com o motivo. */
function SuggestionLine({ suggestion }: { suggestion: LoadSuggestion }) {
  const up = suggestion.kind === "up";
  return (
    <div
      data-testid="sugestao-carga"
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-2.5 py-2 ring-1",
        up ? "bg-acid/10 ring-acid/40" : "bg-ink-soft ring-ink-line",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
          up ? "bg-acid text-ink" : "bg-ink-line text-paper",
        )}
        aria-hidden
      >
        {up ? <ArrowUp className="size-3.5" strokeWidth={3} /> : <Equal className="size-3.5" strokeWidth={3} />}
      </span>
      <p className="min-w-0 flex-1 text-sm">
        <span className={cn("font-semibold", up && "text-acid")}>
          {up ? `Subir carga: hoje tente ${formatKg(suggestion.weightKg)}` : `Manter ${formatKg(suggestion.weightKg)}`}
        </span>
        <span className="block text-xs text-stone">{suggestion.reason}</span>
      </p>
    </div>
  );
}

type SetRowProps = {
  set: LocalSet;
  position: number;
  exerciseName: string;
  error?: string;
  autoFocus: boolean;
  onChange: (set: LocalSet) => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

function SetRow({ set, position, exerciseName, error, autoFocus, onChange, onDuplicate, onRemove }: SetRowProps) {
  const [weight, setWeight] = useState(formatWeightInput(set.weightKg));
  const [reps, setReps] = useState(set.reps === null ? "" : String(set.reps));
  const [notes, setNotes] = useState(set.notes ?? "");
  const [localError, setLocalError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const label = `série ${position} de ${exerciseName}`;
  const detailsId = `detalhes-${set.id}`;
  const shownError = localError ?? error;

  function commit(next: { weight?: string; reps?: string } = {}) {
    const parsedWeight = parseWeight(next.weight ?? weight);
    const parsedReps = parseReps(next.reps ?? reps);
    if (parsedWeight === undefined) return setLocalError("Carga inválida. Use números, como 42,5.");
    if (parsedReps === undefined) return setLocalError("Repetições inválidas. Use um número inteiro.");
    setLocalError(parsedReps === null ? "Informe as repetições para salvar a série." : null);

    const nextNotes = notes.trim() || null;
    if (parsedWeight === set.weightKg && parsedReps === set.reps && nextNotes === set.notes) return;
    onChange({ ...set, weightKg: parsedWeight, reps: parsedReps, notes: nextNotes });
  }

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="set-row"
    >
      <div className="grid grid-cols-[1.25rem_1fr_1fr_2.25rem] items-center gap-1.5">
        <span className="text-center font-display text-xl leading-none text-stone">{position}</span>
        <Stepper
          label={`Carga em kg, ${label}`}
          unit="kg"
          step={2.5}
          inputMode="decimal"
          enterKeyHint="next"
          placeholder="0"
          value={weight}
          autoFocus={autoFocus}
          invalid={Boolean(shownError)}
          onChange={setWeight}
          onStep={(value) => {
            setWeight(value);
            commit({ weight: value });
          }}
          onCommit={() => commit()}
        />
        <Stepper
          label={`Repetições, ${label}`}
          unit="reps"
          step={1}
          inputMode="numeric"
          enterKeyHint="done"
          placeholder="–"
          value={reps}
          invalid={Boolean(shownError)}
          onChange={setReps}
          onStep={(value) => {
            setReps(value);
            commit({ reps: value });
          }}
          onCommit={() => commit()}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9"
          onClick={() => {
            setOpen((value) => !value);
            setConfirming(false);
          }}
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={`Mais opções da ${label}`}
          title="Duplicar, observação e excluir"
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </Button>
      </div>

      {set.reps !== null ? (
        <EffortPicker
          value={set.repsInReserve ?? null}
          label={label}
          onChange={(repsInReserve) => onChange({ ...set, repsInReserve })}
        />
      ) : null}

      {set.notes && !open ? <p className="pl-7 text-xs text-stone">“{set.notes}”</p> : null}

      {shownError ? (
        <p role="alert" className="pl-7 text-xs text-danger">
          {shownError}
        </p>
      ) : null}

      {open ? (
        <div id={detailsId} className="flex flex-col gap-2 rounded-xl bg-ink p-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={set.reps === null}
            onClick={() => {
              onDuplicate();
              setOpen(false);
            }}
          >
            <Copy className="size-4" aria-hidden />
            Duplicar série
          </Button>
          <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-stone">
            Observação
            <Input
              value={notes}
              maxLength={200}
              placeholder="Ex.: pegada fechada, última com ajuda"
              onChange={(event) => setNotes(event.target.value)}
              onBlur={() => commit()}
              className="h-11 text-sm normal-case tracking-normal"
            />
          </label>
          {confirming ? (
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setConfirming(false)}>
                Cancelar
              </Button>
              <Button type="button" variant="danger" size="sm" onClick={onRemove}>
                Sim, excluir
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-danger"
              onClick={() => setConfirming(true)}
            >
              Excluir série
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

const EFFORT_OPTIONS = [
  { value: 0, label: "0", title: "No limite: não sairia mais nenhuma" },
  { value: 1, label: "1", title: "Sairia mais 1" },
  { value: 2, label: "2", title: "Sairiam mais 2" },
  { value: 3, label: "3+", title: "Sairiam 3 ou mais" },
];

/** "no limite", "+1", "+3" — para o resumo da última vez. */
function effortShort(value: number) {
  return value === 0 ? "no limite" : `sobrou ${value === 3 ? "3+" : value}`;
}

/**
 * Esforço da série (opcional): quantas repetições ainda sairiam. Um toque
 * escolhe; tocar de novo no mesmo desmarca. Ajuda a sugerir a próxima carga.
 */
function EffortPicker({
  value,
  label,
  onChange,
}: {
  value: number | null;
  label: string;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="flex items-center gap-2 pl-7" role="radiogroup" aria-label={`Repetições que ainda sairiam, ${label}`}>
      <span className="text-xs text-stone">Sobraram</span>
      <div className="flex gap-1">
        {EFFORT_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.title}
              title={option.title}
              onClick={() => onChange(selected ? null : option.value)}
              className={cn(
                "hit-area h-7 min-w-8 rounded-full px-2 text-xs font-semibold ring-1 transition-colors",
                selected ? "bg-violet-soft text-ink ring-violet-soft" : "text-stone ring-ink-line hover:text-paper",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <span className="text-xs text-stone">{value === null ? "reps?" : value === 0 ? "no limite" : "reps"}</span>
    </div>
  );
}

/**
 * Campo com botões − e + dos lados: ajustar a carga ou as repetições vira um
 * toque, sem abrir o teclado. Digitar continua possível no meio.
 */
function Stepper({
  label,
  unit,
  step,
  value,
  invalid,
  onChange,
  onStep,
  onCommit,
  ...input
}: {
  label: string;
  unit: string;
  step: number;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
  onStep: (value: string) => void;
  onCommit: () => void;
} & Pick<ComponentProps<"input">, "inputMode" | "enterKeyHint" | "placeholder" | "autoFocus">) {
  function bump(direction: 1 | -1) {
    const current = Number(value.trim().replace(",", ".")) || 0;
    const next = Math.max(0, Math.round((current + direction * step) * 100) / 100);
    onStep(String(next).replace(".", ","));
  }
  const buttonClass =
    "flex h-11 w-8 shrink-0 items-center justify-center text-stone transition-colors hover:text-paper active:bg-ink-line active:text-acid disabled:opacity-40";

  return (
    <div
      className={cn(
        "flex h-11 items-center overflow-hidden rounded-xl bg-ink ring-1 ring-ink-line focus-within:ring-2 focus-within:ring-acid",
        invalid && "ring-danger",
      )}
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => bump(-1)}
        disabled={(Number(value.replace(",", ".")) || 0) <= 0}
        aria-label={`Diminuir ${step.toString().replace(".", ",")} ${unit}`}
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <input
        {...input}
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
        className="h-full w-full min-w-0 bg-transparent text-center text-lg font-semibold text-paper placeholder:text-stone focus:outline-none"
      />
      <button
        type="button"
        className={buttonClass}
        onClick={() => bump(1)}
        aria-label={`Aumentar ${step.toString().replace(".", ",")} ${unit}`}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** "8-12" → 8. Usado para sugerir as repetições da primeira série. */
function firstNumber(text: string | null) {
  const match = text?.match(/\d+/);
  return match ? Math.min(Number(match[0]), 1000) : null;
}

/** undefined = inválido; null = vazio. */
function parseWeight(text: string): number | null | undefined {
  const value = text.trim().replace(",", ".");
  if (value === "") return null;
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(value)) return undefined;
  return Number(value);
}

function parseReps(text: string): number | null | undefined {
  const value = text.trim();
  if (value === "") return null;
  if (!/^\d{1,4}$/.test(value) || Number(value) > 1000) return undefined;
  return Number(value);
}

function formatWeightInput(value: number | null) {
  return value === null ? "" : String(value).replace(".", ",");
}

/** Concluído: bateu as séries da meta ou, sem meta, tem ao menos uma série. */
function isDone(exercise: LocalExercise) {
  const done = exercise.sets.filter((set) => set.reps !== null).length;
  return exercise.targetSets !== null ? done >= exercise.targetSets : done > 0;
}

function volumeOf(sets: LocalSet[]) {
  return sets.reduce((total, set) => total + (set.reps ?? 0) * (set.weightKg ?? 0), 0);
}
