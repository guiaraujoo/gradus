import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-4 px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-acid">
        Sem conexão
      </p>
      <h1 className="font-display text-6xl uppercase leading-none">
        Sem sinal por aqui.
      </h1>
      <p className="text-stone">
        Verifique sua internet e tente de novo. Assim que a conexão voltar, o
        Gradus continua de onde parou.
      </p>
    </main>
  );
}
