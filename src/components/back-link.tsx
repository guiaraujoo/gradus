import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/**
 * Botão de voltar, igual em todas as telas: sempre "Voltar", no mesmo lugar.
 * O destino continua disponível para leitores de tela ("Voltar para Treinos").
 */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={`Voltar para ${label}`}
      className="inline-flex h-9 w-fit items-center gap-1 rounded-full bg-ink-soft pr-4 pl-2.5 text-sm font-semibold text-paper ring-1 ring-ink-line transition-colors hover:bg-ink-line"
    >
      <ChevronLeft className="size-4" aria-hidden />
      Voltar
    </Link>
  );
}
