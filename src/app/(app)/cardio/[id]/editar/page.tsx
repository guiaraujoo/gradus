import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { modalityConfig } from "@/lib/cardio";
import { getCardio } from "@/lib/data/cardio";
import { toLocalInput } from "@/lib/dates";
import { deleteCardio, updateCardio } from "../../actions";
import { CardioForm } from "../../cardio-form";

export const metadata: Metadata = { title: "Editar cardio" };

const text = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

export default function EditCardioPage({ params }: PageProps<"/cardio/[id]/editar">) {
  return (
    <Suspense fallback={<Card className="h-[32rem] animate-pulse" />}>
      <EditContent params={params} />
    </Suspense>
  );
}

async function EditContent({ params }: { params: PageProps<"/cardio/[id]/editar">["params"] }) {
  const { id } = await params;
  const [cardio] = await Promise.all([getCardio(id), connection()]);
  if (!cardio) notFound();

  const multiple = cardio.segments.length > 1;
  const segments = cardio.segments.length > 0 ? cardio.segments : [null];

  return (
    <>
      <BackLink href={`/cardio/${cardio.id}`} label="Atividade" />
      <PageHeader eyebrow="Cardio" title="Editar atividade" />
      <Card>
        <CardioForm
          action={updateCardio.bind(null, cardio.id)}
          now={toLocalInput(new Date())}
          defaultValues={{
            modality: modalityConfig(cardio.modality).value,
            performedAt: toLocalInput(new Date(cardio.performedAt)),
            durationMinutes: multiple ? "" : text(cardio.durationMinutes),
            distanceKm: text(cardio.distanceKm),
            notes: cardio.notes ?? "",
            segments: segments.map((segment) => ({
              durationMinutes: multiple ? text(segment?.durationMinutes ?? null) : "",
              speedKmh: text(segment?.speedKmh ?? null),
              inclinePercent: text(segment?.inclinePercent ?? null),
              intensity: text(segment?.intensity ?? null),
            })),
          }}
          submitLabel="Salvar alterações"
        />
      </Card>
      <ConfirmAction
        action={deleteCardio.bind(null, cardio.id)}
        label="Excluir atividade"
        confirmMessage="Excluir este cardio? Ele some do histórico."
      />
    </>
  );
}
