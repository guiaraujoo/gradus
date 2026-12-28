"use client";

import { useRef, useState } from "react";
import { CalendarX2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  exerciseName: string;
  /** Séries já registradas hoje neste exercício (serão apagadas). */
  setCount: number;
  onConfirm: () => Promise<string | null>;
};

/**
 * Tirar um exercício só do treino de hoje, com confirmação. A ficha do treino
 * não muda: na próxima vez ele aparece de novo.
 */
export function SkipExerciseButton({ exerciseName, setCount, onConfirm }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    if (!pending) dialogRef.current?.close();
  };

  async function confirm() {
    setPending(true);
    setError(null);
    const failure = await onConfirm();
    setPending(false);
    if (failure) setError(failure);
    else dialogRef.current?.close();
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="-mt-1.5 -mr-2 size-9 shrink-0 text-stone hover:text-danger"
        aria-label={`Tirar ${exerciseName} do treino de hoje`}
        title="Tirar do treino de hoje"
        aria-haspopup="dialog"
        onClick={() => {
          setError(null);
          dialogRef.current?.showModal();
        }}
      >
        <X className="size-5" aria-hidden />
      </Button>
      <dialog
        ref={dialogRef}
        aria-label={`Tirar ${exerciseName} do treino de hoje?`}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="m-auto w-[min(22rem,calc(100vw-2.5rem))] rounded-3xl bg-ink-soft p-0 text-paper shadow-2xl ring-1 ring-ink-line backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="flex flex-col gap-4 p-5">
          <span className="flex size-11 items-center justify-center rounded-full bg-danger/15 text-danger" aria-hidden>
            <CalendarX2 className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl uppercase leading-none">Tirar de hoje?</h2>
            <p className="text-sm text-stone">
              <span className="font-semibold text-paper">{exerciseName}</span> sai só do treino de hoje. Ele continua na
              ficha do treino e volta na próxima vez.
              {setCount > 0
                ? ` ${setCount === 1 ? "A série registrada hoje será apagada." : `As ${setCount} séries registradas hoje serão apagadas.`}`
                : ""}
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" autoFocus onClick={close} disabled={pending}>
              Cancelar
            </Button>
            <Button type="button" variant="danger" onClick={() => void confirm()} disabled={pending}>
              {pending ? "Tirando…" : "Tirar de hoje"}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
