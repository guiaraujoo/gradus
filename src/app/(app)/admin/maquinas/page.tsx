import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { CatalogImage } from "@/components/catalog-image";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAdminMachines } from "@/lib/data/catalog-admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Máquinas · Admin" };

export default function AdminMachinesPage() {
  return (
    <>
      <BackLink href="/admin" label="Admin" />
      <PageHeader eyebrow="Catálogo" title="Máquinas" />
      <Link href="/admin/maquinas/novo" className={cn(buttonVariants(), "w-full")}>
        <Plus className="size-5" aria-hidden />
        Nova máquina
      </Link>
      <Suspense fallback={<Card className="h-72 animate-pulse" />}>
        <MachineList />
      </Suspense>
    </>
  );
}

async function MachineList() {
  const machines = await getAdminMachines();
  if (machines.length === 0) {
    return <Card className="py-8 text-center text-stone">Nenhuma máquina cadastrada.</Card>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {machines.map((machine) => (
        <li key={machine.id}>
          <Link
            href={`/admin/maquinas/${machine.id}`}
            className="flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-ink-line hover:bg-ink-line/40"
          >
            <CatalogImage path={machine.imagePath} kind="machine" className="size-14 rounded-xl" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold leading-tight">{machine.name}</span>
              <span className="block text-sm text-stone">
                {machine.exerciseCount} {machine.exerciseCount === 1 ? "exercício" : "exercícios"}
                {machine.description ? ` · ${machine.description}` : ""}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
