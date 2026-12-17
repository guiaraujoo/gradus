import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getBodyWeight } from "@/lib/data/body-weight";
import { deleteBodyWeight, updateBodyWeight } from "../actions";
import { WeightForm } from "../weight-form";

export const metadata: Metadata = { title: "Editar pesagem" };

export default function EditBodyWeightPage({ params }: PageProps<"/evolucao/peso/[id]">) {
  return (
    <>
      <BackLink href="/evolucao/peso" label="Peso corporal" />
      <PageHeader eyebrow="Peso corporal" title="Editar pesagem" />
      <Suspense fallback={<Card className="h-72 animate-pulse" />}>
        <EditContent params={params} />
      </Suspense>
    </>
  );
}

async function EditContent({ params }: { params: PageProps<"/evolucao/peso/[id]">["params"] }) {
  const { id } = await params;
  const record = await getBodyWeight(id);
  if (!record) notFound();

  return (
    <>
      <Card>
        <WeightForm
          action={updateBodyWeight.bind(null, record.id)}
          today={record.today}
          defaultValues={{
            weightKg: String(record.weightKg).replace(".", ","),
            measuredOn: record.measuredOn,
            notes: record.notes ?? "",
          }}
          submitLabel="Salvar alterações"
        />
      </Card>
      <ConfirmAction
        action={deleteBodyWeight.bind(null, record.id)}
        label="Excluir pesagem"
        confirmMessage="Excluir esta pesagem? Ela some do histórico e do gráfico."
      />
    </>
  );
}
