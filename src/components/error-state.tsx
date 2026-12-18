"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { RotateCw, WifiOff } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Tela de erro inesperado: em vez da página genérica do Next, explica o que
 * houve em português e oferece tentar de novo. Sem conexão, diz isso.
 */
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const [offline, setOffline] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    console.error(error);
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <section role="alert" className="flex flex-col items-start gap-4 py-10">
      {offline ? <WifiOff className="size-10 text-violet-soft" aria-hidden /> : null}
      <h1 className="font-display text-5xl uppercase leading-[0.9]">
        {offline ? "Sem conexão" : "Algo deu errado"}
      </h1>
      <p className="text-stone">
        {offline
          ? "Não foi possível carregar esta tela. Confira a internet e tente de novo."
          : "Não conseguimos carregar esta tela agora. Seus registros continuam salvos."}
      </p>
      <div className="flex w-full flex-col gap-3">
        <Button type="button" onClick={() => startTransition(retry)} disabled={pending} aria-busy={pending || undefined}>
          <RotateCw className="size-4" aria-hidden />
          {pending ? "Tentando…" : "Tentar de novo"}
        </Button>
        <Link href="/inicio" className={buttonVariants({ variant: "secondary" })}>
          Voltar ao início
        </Link>
      </div>
      {digest ? <p className="text-xs text-stone">Código do erro: {digest}</p> : null}
    </section>
  );
}
