import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Evolução" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader eyebrow="Progressão" title="Evolução" />
      <ComingSoon
        feature="F05 · F06 · F08 · F13"
        description="Histórico de treinos, progressão de carga por exercício, gráficos e acompanhamento do peso corporal."
      />
    </>
  );
}
