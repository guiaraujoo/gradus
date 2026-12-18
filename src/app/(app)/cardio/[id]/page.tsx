import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, Pencil } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { CardioIcon } from "@/components/cardio-icon";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cardioLabel, formatMinutes, formatPace, modalityConfig } from "@/lib/cardio";
import { cardioStats, getCardio, type Cardio } from "@/lib/data/cardio";
import { formatLongDate, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Cardio" };

const NOTICES: Record<string, string> = {
  registrado: "Atividade registrada.",
  salvo: "Alterações salvas.",
};

const number = (value: number, digits = 1) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits }).format(value);

export default function CardioPage({ params, searchParams }: PageProps<"/cardio/[id]">) {
  return (
    <Suspense fallback={<Card className="h-80 animate-pulse" />}>
      <CardioDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CardioDetail({
  params,
  searchParams,
}: Pick<PageProps<"/cardio/[id]">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const cardio = await getCardio(id);
  if (!cardio) notFound();

  const config = modalityConfig(cardio.modality);
  const stats = cardioStats(cardio);
  const notice = typeof query.aviso === "string" ? NOTICES[query.aviso] : undefined;
  const usesPace = cardio.modality === "corrida" || cardio.modality === "caminhada";

  const tiles: { label: string; value: string; detail?: string }[] = [
    { label: "Duração", value: formatMinutes(cardio.durationMinutes) },
  ];
  if (stats.distanceKm !== null) {
    tiles.push({
      label: "Distância",
      value: `${stats.distanceKm < 10 ? number(stats.distanceKm, 2) : number(stats.distanceKm)} km`,
      detail: stats.distanceEstimated ? "estimada pela velocidade" : undefined,
    });
  }
  if (usesPace && stats.paceMinPerKm !== null) {
    tiles.push({ label: "Ritmo médio", value: formatPace(stats.paceMinPerKm) });
  } else if (stats.avgSpeedKmh !== null) {
    tiles.push({ label: "Vel. média", value: `${number(stats.avgSpeedKmh)} km/h` });
  }
  if (stats.maxLevel !== null) {
    tiles.push({ label: cardio.modality === "outro" ? "Esforço máx." : "Nível máx.", value: String(stats.maxLevel) });
  }

  return (
    <>
      <BackLink href="/historico/cardio" label="Cardio" />
      {notice ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          {notice}
        </p>
      ) : null}
      <header className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-violet-soft">
          <CardioIcon modality={cardio.modality} className="size-4" />
          Cardio
        </p>
        <h1 className="break-words font-display text-5xl uppercase leading-[0.9]">{cardioLabel(cardio.modality)}</h1>
        <p className="text-stone first-letter:uppercase">
          {formatLongDate(cardio.performedAt)} · {formatTime(cardio.performedAt)}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <Card key={tile.label} className="flex flex-col gap-1 p-3">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">{tile.label}</dt>
            <dd className="font-display text-3xl leading-none break-words">{tile.value}</dd>
            {tile.detail ? <dd className="text-xs text-stone">{tile.detail}</dd> : null}
          </Card>
        ))}
      </dl>

      {config.speed || config.incline || config.level ? <Segments cardio={cardio} /> : null}

      {cardio.notes ? (
        <Card className="flex flex-col gap-1">
          <h2 className="text-[11px] font-medium uppercase tracking-wider text-stone">Observação</h2>
          <p className="whitespace-pre-line break-words">{cardio.notes}</p>
        </Card>
      ) : null}

      <Link href={`/cardio/${cardio.id}/editar`} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
        <Pencil className="size-4" aria-hidden />
        Editar ou excluir
      </Link>
    </>
  );
}

/** Trechos com as mudanças de velocidade, inclinação ou nível. */
function Segments({ cardio }: { cardio: Cardio }) {
  const config = modalityConfig(cardio.modality);
  const filled = cardio.segments.filter(
    (segment) => segment.speedKmh !== null || segment.inclinePercent !== null || segment.intensity !== null,
  );
  if (filled.length === 0) return null;

  const multiple = cardio.segments.length > 1;
  const rows = cardio.segments.map((segment, index) => ({
    ...segment,
    start: cardio.segments.slice(0, index).reduce((total, previous) => total + (previous.durationMinutes ?? 0), 0),
  }));

  return (
    <section aria-labelledby="trechos-titulo" className="flex flex-col gap-3">
      <h2 id="trechos-titulo" className="font-display text-2xl uppercase">
        {multiple ? "Mudanças de ritmo" : "Ritmo"}
      </h2>
      <Card className="p-0">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-stone">
            <tr className="border-b border-ink-line">
              {multiple ? <th className="px-4 py-3 font-medium">Trecho</th> : null}
              {config.speed ? <th className="px-3 py-3 text-right font-medium">km/h</th> : null}
              {config.incline ? <th className="px-3 py-3 text-right font-medium">Incl.</th> : null}
              {config.level ? (
                <th className="px-4 py-3 text-right font-medium">{cardio.modality === "outro" ? "Esforço" : "Nível"}</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-ink-line last:border-0">
                {multiple ? (
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="block font-semibold">{formatMinutes(row.durationMinutes ?? 0)}</span>
                    <span className="block text-xs text-stone">
                      do min {number(row.start)} ao {number(row.start + (row.durationMinutes ?? 0))}
                    </span>
                  </th>
                ) : null}
                {config.speed ? <Cell value={row.speedKmh} /> : null}
                {config.incline ? <Cell value={row.inclinePercent} suffix="%" /> : null}
                {config.level ? <Cell value={row.intensity} /> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  );
}

function Cell({ value, suffix = "" }: { value: number | null; suffix?: string }) {
  return (
    <td className="px-3 py-3 text-right font-display text-xl tabular-nums last:pr-4">
      {value === null ? <span className="text-stone">—</span> : `${number(value)}${suffix}`}
    </td>
  );
}
