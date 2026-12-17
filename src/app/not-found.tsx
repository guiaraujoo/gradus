import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-6">
      <p className="font-display text-2xl uppercase text-acid">Gradus</p>
      <h1 className="font-display text-6xl uppercase leading-[0.9]">Página não encontrada</h1>
      <p className="text-stone">O endereço pode estar errado ou o conteúdo foi removido.</p>
      <Link href="/inicio" className={buttonVariants({ variant: "secondary" })}>
        Voltar ao início
      </Link>
    </main>
  );
}
