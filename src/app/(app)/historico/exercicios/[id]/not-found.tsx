import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function ExerciseNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-4xl uppercase">Exercício não encontrado</h1>
      <p className="text-stone">Ele pode ter sido removido do catálogo.</p>
      <Link href="/historico/exercicios" className={buttonVariants({ variant: "secondary" })}>
        Ver exercícios do histórico
      </Link>
    </div>
  );
}
