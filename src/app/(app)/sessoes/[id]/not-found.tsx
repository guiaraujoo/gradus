import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function SessionNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-4xl uppercase">Treino não encontrado</h1>
      <p className="text-stone">Ele pode ter sido descartado ou o link está incorreto.</p>
      <Link href="/historico" className={buttonVariants({ variant: "secondary" })}>
        Ver histórico
      </Link>
    </div>
  );
}
