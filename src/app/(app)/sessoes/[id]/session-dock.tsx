"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CloudOff, Flag, RotateCw, SkipForward, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/*
 * Barra fixa do treino em andamento, logo acima do menu: tempo de treino,
 * progresso e o botão Finalizar sempre à mão. Acima dela aparecem, quando
 * for o caso, o cronômetro de descanso e o aviso de sem conexão.
 */

/** Descanso padrão depois de cada série, em segundos. */
export const DEFAULT_REST_SECONDS = 90;

const restKey = (sessionId: string) => `gradus:descanso:${sessionId}`;

type RestState = { endsAt: number; total: number } | null;

/**
 * Cronômetro de descanso. Guarda o horário de término (e não os segundos
 * restantes), então continua certo com a tela apagada, ao trocar de aba ou
 * ao recarregar a página.
 */
export function useRestTimer(sessionId: string) {
  const [rest, setRest] = useState<RestState>(null);
  const [now, setNow] = useState(() => Date.now());
  const [justEnded, setJustEnded] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const loaded = useRef(false);

  const save = useCallback(
    (value: RestState) => {
      setRest(value);
      try {
        if (value) localStorage.setItem(restKey(sessionId), JSON.stringify(value));
        else localStorage.removeItem(restKey(sessionId));
      } catch {
        // Sem armazenamento: o cronômetro vale só enquanto a página estiver aberta
      }
    },
    [sessionId],
  );

  // Retoma um descanso que estava correndo antes de recarregar
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    try {
      const stored = JSON.parse(localStorage.getItem(restKey(sessionId)) ?? "null") as RestState;
      // Sincroniza com o armazenamento do aparelho, só ao abrir
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored && stored.endsAt > Date.now()) setRest(stored);
      else localStorage.removeItem(restKey(sessionId));
    } catch {
      // ignora dados inválidos
    }
  }, [sessionId]);

  useEffect(() => {
    if (!rest) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [rest]);

  const remaining = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  // Fim do descanso: vibra, toca um bipe curto e mostra o aviso por alguns segundos
  useEffect(() => {
    if (!rest || remaining > 0) return;
    // O descanso acabou: limpa o cronômetro (efeito de um relógio externo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    save(null);
    setJustEnded(true);
    navigator.vibrate?.([250, 120, 250]);
    beep(audio.current);
    const timer = window.setTimeout(() => setJustEnded(false), 5000);
    return () => window.clearTimeout(timer);
  }, [rest, remaining, save]);

  return {
    /** null = sem descanso correndo. */
    remaining: rest ? remaining : null,
    total: rest?.total ?? 0,
    justEnded,
    start(seconds = DEFAULT_REST_SECONDS) {
      // Chamado a partir de um toque: é quando o navegador libera o som
      audio.current ??= createAudio();
      void audio.current?.resume().catch(() => {});
      setJustEnded(false);
      setNow(Date.now());
      save({ endsAt: Date.now() + seconds * 1000, total: seconds });
    },
    add(seconds: number) {
      if (rest) save({ endsAt: rest.endsAt + seconds * 1000, total: rest.total + seconds });
    },
    skip() {
      save(null);
      setJustEnded(false);
    },
  };
}

function createAudio(): AudioContext | null {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Context ? new Context() : null;
  } catch {
    return null;
  }
}

/** Dois bipes curtos. No iPhone, onde o navegador não vibra, é o aviso sonoro. */
function beep(context: AudioContext | null) {
  if (!context) return;
  try {
    for (const start of [0, 0.25]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, context.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.3, context.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + 0.18);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(context.currentTime + start);
      oscillator.stop(context.currentTime + start + 0.2);
    }
  } catch {
    // Sem som: o aviso visual continua
  }
}

/** Tempo desde o início do treino, atualizado a cada segundo. */
function useElapsed(startedAt: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  // Antes de montar (na renderização do servidor) não há relógio
  return now === null ? null : Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
}

export function formatClock(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes);
  return `${hours > 0 ? `${hours}:` : ""}${mm}:${String(seconds).padStart(2, "0")}`;
}

type DockProps = {
  startedAt: string;
  doneExercises: number;
  totalExercises: number;
  rest: ReturnType<typeof useRestTimer>;
  offline: ReactNode;
  finishError: string | null;
  onFinish: () => Promise<void>;
};

export function SessionDock({ startedAt, doneExercises, totalExercises, rest, offline, finishError, onFinish }: DockProps) {
  const elapsed = useElapsed(startedAt);
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const missing = totalExercises - doneExercises;

  async function finish() {
    setFinishing(true);
    try {
      await onFinish();
    } finally {
      setFinishing(false);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-30 px-3 pb-2">
      <div className="mx-auto flex max-w-md flex-col gap-2">
        {offline}

        {rest.remaining !== null ? (
          <RestPill remaining={rest.remaining} total={rest.total} onAdd={() => rest.add(30)} onSkip={rest.skip} />
        ) : rest.justEnded ? (
          <p
            role="status"
            className="pointer-events-auto flex h-14 items-center justify-center gap-2 rounded-2xl bg-acid font-semibold text-ink shadow-xl"
          >
            <Check className="size-5" aria-hidden />
            Descanso encerrado. Bora para a próxima!
          </p>
        ) : null}

        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-ink-soft/95 p-2 pl-4 shadow-2xl ring-1 ring-ink-line backdrop-blur">
          {confirming ? (
            <>
              <p className="min-w-0 flex-1 text-sm leading-tight">
                <span className="block font-semibold">Finalizar treino?</span>
                {missing > 0 ? (
                  <span className="text-stone">
                    {missing === 1 ? "1 exercício ainda não foi concluído." : `${missing} exercícios ainda não foram concluídos.`}
                  </span>
                ) : (
                  <span className="text-stone">Todos os exercícios concluídos.</span>
                )}
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                Voltar
              </Button>
              <Button type="button" size="sm" className="h-11 px-4" disabled={finishing} onClick={() => void finish()}>
                {finishing ? "Finalizando…" : "Finalizar"}
              </Button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl leading-none tabular-nums" aria-label="Tempo de treino">
                    {elapsed === null ? "–" : formatClock(elapsed)}
                  </span>
                </p>
                <p className="text-xs text-stone">
                  {doneExercises} de {totalExercises} {totalExercises === 1 ? "exercício" : "exercícios"}
                </p>
              </div>
              <div
                className="flex gap-1"
                role="progressbar"
                aria-label="Exercícios concluídos"
                aria-valuemin={0}
                aria-valuemax={totalExercises}
                aria-valuenow={doneExercises}
              >
                {Array.from({ length: Math.min(totalExercises, 10) }, (_, index) => (
                  <span
                    key={index}
                    className={cn("h-6 w-1.5 rounded-full", index < doneExercises ? "bg-acid" : "bg-ink-line")}
                  />
                ))}
              </div>
              <Button type="button" size="sm" className="h-11 px-4" onClick={() => setConfirming(true)}>
                <Flag className="size-4" aria-hidden />
                Finalizar
              </Button>
            </>
          )}
        </div>
        {finishError ? (
          <p role="alert" className="pointer-events-auto rounded-xl bg-danger px-3 py-2 text-center text-sm font-semibold text-ink">
            {finishError}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function RestPill({
  remaining,
  total,
  onAdd,
  onSkip,
}: {
  remaining: number;
  total: number;
  onAdd: () => void;
  onSkip: () => void;
}) {
  const progress = total > 0 ? remaining / total : 0;
  return (
    <section
      aria-label="Descanso"
      className="pointer-events-auto relative flex h-14 items-center gap-2 overflow-hidden theme-dark rounded-2xl bg-violet-soft/95 pl-4 pr-1.5 text-ink shadow-xl"
    >
      {/* Faixa que esvazia conforme o tempo passa */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-ink/10 transition-[width] duration-300 ease-linear"
        style={{ width: `${(1 - progress) * 100}%` }}
      />
      <Timer className="relative size-5 shrink-0" aria-hidden />
      <p className="relative min-w-0 flex-1 leading-none">
        <span className="block text-[11px] font-semibold uppercase tracking-wider">Descanso</span>
        <span className="font-display text-3xl tabular-nums" aria-live="off">
          {formatClock(remaining)}
        </span>
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="relative h-11 rounded-full bg-ink/10 px-3 text-sm font-bold hover:bg-ink/20"
      >
        +30 s
      </button>
      <button
        type="button"
        onClick={onSkip}
        className="relative inline-flex h-11 items-center gap-1 rounded-full bg-ink px-3 text-sm font-bold text-paper"
      >
        <SkipForward className="size-4" aria-hidden />
        Pular
      </button>
    </section>
  );
}

/** Aviso de sem conexão, dentro da barra fixa do treino. */
export function OfflinePill({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className="pointer-events-auto inline-flex items-center justify-center gap-2 self-center rounded-full bg-danger px-4 py-2.5 text-sm font-semibold text-ink shadow-lg"
    >
      <CloudOff className="size-4" aria-hidden />
      Sem conexão · {text}
      <RotateCw className="size-4" aria-hidden />
      <span className="sr-only">Tentar de novo</span>
    </button>
  );
}
