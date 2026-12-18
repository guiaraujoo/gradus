import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { toLocalInput } from "@/lib/dates";
import { createCardio } from "../actions";
import { CardioForm } from "../cardio-form";

export const metadata: Metadata = { title: "Registrar cardio" };

export default function NewCardioPage() {
  return (
    <>
      <BackLink href="/historico/cardio" label="Cardio" />
      <PageHeader eyebrow="Atividades" title="Registrar cardio" />
      <Suspense fallback={<Card className="h-[32rem] animate-pulse" />}>
        <NewCardio />
      </Suspense>
    </>
  );
}

async function NewCardio() {
  // A data padrão é o horário da requisição, não o do build
  await connection();
  return (
    <Card>
      <CardioForm action={createCardio} now={toLocalInput(new Date())} submitLabel="Salvar atividade" />
    </Card>
  );
}
