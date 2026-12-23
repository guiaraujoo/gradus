import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function MonthNotFound() {
  return (
    <Card className="flex flex-col items-center gap-4 py-10 text-center">
      <p className="text-stone">Esse mês não existe ou ainda não chegou.</p>
      <Link href="/evolucao" className={buttonVariants({ variant: "secondary", size: "sm" })}>
        Voltar para Evolução
      </Link>
    </Card>
  );
}
