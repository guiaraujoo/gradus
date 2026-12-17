import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function BodyWeightNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-4xl uppercase">Pesagem não encontrada</h1>
      <p className="text-stone">Ela pode ter sido excluída.</p>
      <Link href="/evolucao/peso" className={buttonVariants({ variant: "secondary" })}>
        Voltar para peso corporal
      </Link>
    </div>
  );
}
