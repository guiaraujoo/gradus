"use client";

import { useRef } from "react";
import { Trash2, X } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";

type Props = { action: () => Promise<void>; exerciseName: string };

/**
 * Remover um exercício do treino pede confirmação (F10). O histórico do
 * exercício continua: só o planejamento (séries e repetições alvo) se perde.
 *
 * A confirmação é um <dialog> nativo: fica por cima de tudo (inclusive dos
 * outros cartões da lista arrastável), com fundo escurecido, Esc fecha e o
 * foco volta para o botão ao fechar.
 */
export function RemoveExerciseButton({ action, exerciseName }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-stone hover:text-danger"
        aria-label={`Remover ${exerciseName} do treino`}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <X className="size-5" aria-hidden />
      </Button>
      <dialog
        ref={dialogRef}
        aria-label={`Remover ${exerciseName}?`}
        // Tocar fora da caixa fecha
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-auto w-[min(22rem,calc(100vw-2.5rem))] rounded-3xl bg-ink-soft p-0 text-paper shadow-2xl ring-1 ring-ink-line backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <form action={action} className="flex flex-col gap-4 p-5">
          <span className="flex size-11 items-center justify-center rounded-full bg-danger/15 text-danger" aria-hidden>
            <Trash2 className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl uppercase leading-none">Remover exercício?</h2>
            <p className="text-sm text-stone">
              <span className="font-semibold text-paper">{exerciseName}</span> sai deste treino. As séries já registradas
              continuam no histórico.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" autoFocus onClick={close}>
              Cancelar
            </Button>
            <SubmitButton variant="danger" pendingLabel="Removendo…">
              Remover
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
