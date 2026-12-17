"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";

type ConfirmActionProps = {
  action: () => Promise<void>;
  label: string;
  confirmMessage: string;
  confirmLabel?: string;
};

/**
 * Ação destrutiva em dois passos: o primeiro toque pede confirmação (F10).
 */
export function ConfirmAction({ action, label, confirmMessage, confirmLabel = "Sim, excluir" }: ConfirmActionProps) {
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Garante que a confirmação fique visível acima do menu inferior
  useEffect(() => {
    if (confirming) formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [confirming]);

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" className="w-full text-danger" onClick={() => setConfirming(true)}>
        {label}
      </Button>
    );
  }

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 rounded-2xl p-4 ring-1 ring-danger/60">
      <p role="alert" className="text-sm text-paper">
        {confirmMessage}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
          Cancelar
        </Button>
        <SubmitButton variant="danger" pendingLabel="Excluindo…">
          {confirmLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
