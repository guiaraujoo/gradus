import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { createMachine } from "../../actions";
import { MachineForm } from "../machine-form";

export const metadata: Metadata = { title: "Nova máquina" };

export default function NewMachinePage() {
  return (
    <>
      <BackLink href="/admin/maquinas" label="Máquinas" />
      <PageHeader eyebrow="Catálogo" title="Nova máquina" />
      <Suspense>
        <AdminOnlyForm />
      </Suspense>
    </>
  );
}

async function AdminOnlyForm() {
  await requireAdmin();
  return <MachineForm action={createMachine} submitLabel="Cadastrar máquina" />;
}
