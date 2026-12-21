"use client";

import { useRef } from "react";
import { Maximize2, X } from "lucide-react";
import { CatalogImage } from "@/components/catalog-image";
import { cn } from "@/lib/utils";

/**
 * Ilustração do exercício na sessão, num quadro ao lado do nome, para
 * lembrar o movimento durante o treino. Tocar abre a imagem grande em tela
 * cheia (um <dialog> nativo: fecha com toque, botão ou a tecla Esc).
 */
export function ExercisePhoto({
  path,
  name,
  className,
}: {
  path: string;
  name: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Ver ilustração de ${name} em tela cheia`}
        className={cn("group relative shrink-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-acid", className)}
      >
        <CatalogImage path={path} className="size-full" />
        <span className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full bg-ink/75 text-paper">
          <Maximize2 className="size-3.5" aria-hidden />
        </span>
      </button>
      <dialog
        ref={dialog}
        onClick={() => dialog.current?.close()}
        aria-label={name}
        className="m-auto size-full max-h-none max-w-none bg-ink/95 p-0 backdrop:bg-ink/80"
      >
        <div className="flex size-full flex-col items-center justify-center gap-4 p-5">
          <p className="w-full max-w-md text-center font-display text-3xl uppercase leading-none text-paper">{name}</p>
          <CatalogImage path={path} variant="full" alt={name} className="aspect-square w-full max-w-md rounded-3xl" />
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink-soft px-5 text-sm font-semibold text-paper ring-1 ring-ink-line"
          >
            <X className="size-4" aria-hidden />
            Fechar
          </button>
        </div>
      </dialog>
    </>
  );
}
