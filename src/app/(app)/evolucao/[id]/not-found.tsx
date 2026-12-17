import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function ExerciseProgressNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-4xl uppercase">Exercício não encontrado</h1>
      <p className="text-stone">Ele pode ter sido removido do catálogo.</p>
      <Link href="/evolucao" className={buttonVariants({ variant: "secondary" })}>
        Voltar para evolução
      </Link>
    </div>
  );
}
