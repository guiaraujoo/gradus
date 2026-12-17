import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getAdminMachine } from "@/lib/data/catalog-admin";
import { deleteMachine, updateMachine } from "../../actions";
import { MachineForm } from "../machine-form";

export const metadata: Metadata = { title: "Editar máquina" };

export default function EditMachinePage({ params }: PageProps<"/admin/maquinas/[id]">) {
  return (
    <>
      <BackLink href="/admin/maquinas" label="Máquinas" />
      <Suspense fallback={<Card className="h-72 animate-pulse" />}>
        <EditMachine params={params} />
      </Suspense>
    </>
  );
}

async function EditMachine({ params }: { params: PageProps<"/admin/maquinas/[id]">["params"] }) {
  const { id } = await params;
  const machine = await getAdminMachine(id);
  if (!machine) notFound();

  return (
    <>
      <PageHeader eyebrow="Editar máquina" title={machine.name} />
      <MachineForm action={updateMachine.bind(null, machine.id)} defaultValues={machine} submitLabel="Salvar alterações" />
      <section className="mt-4 border-t border-ink-line pt-6">
        <ConfirmAction
          action={deleteMachine.bind(null, machine.id)}
          label="Excluir máquina"
          confirmMessage={
            machine.exerciseCount > 0
              ? `Excluir "${machine.name}"? ${machine.exerciseCount} ${machine.exerciseCount === 1 ? "exercício continua" : "exercícios continuam"} no catálogo, só que sem máquina vinculada.`
              : `Excluir "${machine.name}"?`
          }
        />
      </section>
    </>
  );
}
