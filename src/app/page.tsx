import { LogoWordmark } from "@/components/logo";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-10 px-6 py-10">
      {/* Logo junto do título, no centro da tela, onde o olhar já está */}
      <section className="flex flex-1 flex-col justify-center gap-6">
        <LogoWordmark title="Gradus" className="mb-2 h-auto w-full max-w-64 self-start text-paper" />
        <h1 className="font-display text-6xl uppercase leading-[0.9]">
          Registre.
          <br />
          Compare.
          <br />
          {/* Marcador em degraus, como a estrela da logo subindo: um degrau por "gradus". */}
          <span className="step-cut-sm mt-2 inline-block bg-acid pt-2.5 pr-12 pb-1.5 pl-3 text-ink">Evolua.</span>
        </h1>
        <p className="text-lg text-stone">
          Anote séries, repetições e cargas em segundos e veja sua progressão
          treino após treino.
        </p>
      </section>

      <div className="flex flex-col gap-3">
        <Link href="/cadastro" className={cn(buttonVariants(), "w-full")}>
          Criar conta
        </Link>
        <Link href="/login" className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
          Já tenho conta
        </Link>
      </div>
    </main>
  );
}
