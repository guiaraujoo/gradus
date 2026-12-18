import { LogoWordmark } from "@/components/logo";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between gap-12 px-6 py-12">
      <LogoWordmark title="Gradus" className="h-7 w-auto self-start text-paper" />

      <section className="flex flex-col gap-6">
        <h1 className="font-display text-7xl uppercase leading-[0.9]">
          Registre.
          <br />
          Compare.
          <br />
          <span className="step-cut mt-2 inline-block bg-acid py-2 pr-20 pl-3 text-ink">Evolua.</span>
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
