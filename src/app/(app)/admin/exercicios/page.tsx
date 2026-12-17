import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAdminExercises, getMuscleGroups } from "@/lib/data/catalog-admin";
import { cn } from "@/lib/utils";
import { AdminExerciseList } from "./exercise-list";

export const metadata: Metadata = { title: "Exercícios · Admin" };

const notices: Record<string, string> = {
  excluido: "Exercício excluído do catálogo.",
  arquivado:
    "O exercício já tinha sido usado em treinos, então foi arquivado: saiu do catálogo, mas o histórico dos usuários foi preservado.",
};

export default function AdminExercisesPage({ searchParams }: PageProps<"/admin/exercicios">) {
  return (
    <>
      <BackLink href="/admin" label="Admin" />
      <PageHeader eyebrow="Catálogo" title="Exercícios" />
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <Link href="/admin/exercicios/novo" className={cn(buttonVariants(), "w-full")}>
        <Plus className="size-5" aria-hidden />
        Novo exercício
      </Link>
      <Suspense fallback={<Card className="h-96 animate-pulse" />}>
        <ExerciseListLoader />
      </Suspense>
    </>
  );
}

async function Notice({ searchParams }: { searchParams: PageProps<"/admin/exercicios">["searchParams"] }) {
  const { aviso } = await searchParams;
  const message = typeof aviso === "string" ? notices[aviso] : undefined;
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl bg-ink-soft p-4 text-sm ring-1 ring-acid">
      {message}
    </p>
  );
}

async function ExerciseListLoader() {
  const [exercises, muscleGroups] = await Promise.all([getAdminExercises(), getMuscleGroups()]);
  return <AdminExerciseList exercises={exercises} muscleGroups={muscleGroups} />;
}
