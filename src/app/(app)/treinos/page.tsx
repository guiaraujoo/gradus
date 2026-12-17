import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Treinos" };

export default function WorkoutsPage() {
  return (
    <>
      <PageHeader eyebrow="Seus treinos" title="Treinos" />
      <ComingSoon
        feature="F02 · F04"
        description="Criar, editar e organizar treinos, e iniciar uma sessão para registrar séries, repetições e cargas."
      />
    </>
  );
}
