import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function WorkoutNotFound() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-5xl uppercase leading-[0.9]">Treino não encontrado</h1>
      <p className="text-stone">Ele pode ter sido excluído ou o link está incorreto.</p>
      <Link href="/treinos" className={buttonVariants({ variant: "secondary" })}>
        Voltar para treinos
      </Link>
    </div>
  );
}
