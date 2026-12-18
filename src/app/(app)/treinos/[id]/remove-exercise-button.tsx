"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";

type Props = { action: () => Promise<void>; exerciseName: string };

/**
 * Remover um exercício do treino pede confirmação (F10). O histórico do
 * exercício continua: só o planejamento (séries e repetições alvo) se perde.
 */
export function RemoveExerciseButton({ action, exerciseName }: Props) {
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const dialogRef = useRef<HTMLFormElement>(null);

  // Move o foco para a confirmação e devolve ao botão ao cancelar
  useEffect(() => {
    if (confirming) {
      cancelRef.current?.focus({ preventScroll: true });
      // Fica visível acima do menu inferior
      dialogRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    else if (wasConfirming.current) triggerRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  return (
    <div className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        className="text-stone hover:text-danger"
        aria-label={`Remover ${exerciseName} do treino`}
        aria-expanded={confirming}
        onClick={() => setConfirming((value) => !value)}
      >
        <X className="size-5" aria-hidden />
      </Button>
      {confirming ? (
        <form
          ref={dialogRef}
          action={action}
          role="alertdialog"
          aria-label={`Remover ${exerciseName}?`}
          onKeyDown={(event) => {
            if (event.key === "Escape") setConfirming(false);
          }}
          className="absolute right-0 top-full z-20 mt-1 flex w-64 flex-col gap-3 rounded-2xl bg-ink-soft p-4 shadow-xl ring-1 ring-danger/60"
        >
          <p className="text-sm">
            Remover <span className="font-semibold">{exerciseName}</span> deste treino? As séries já registradas continuam no
            histórico.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button ref={cancelRef} type="button" variant="secondary" size="sm" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <SubmitButton variant="danger" size="sm" pendingLabel="Removendo…">
              Remover
            </SubmitButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}
