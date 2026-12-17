import type { Metadata } from "next";
import { Suspense } from "react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Início" };

async function Greeting() {
  const user = await getCurrentUser();
  const firstName = user.name.split(" ")[0] || "atleta";
  return <span className="text-acid">{firstName}.</span>;
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={
          <>
            Fala,
            <br />
            <Suspense fallback={<span className="text-acid">…</span>}>
              <Greeting />
            </Suspense>
          </>
        }
      >
        <p className="text-stone">Escolha o treino de hoje e registre cada série.</p>
      </PageHeader>

      <ComingSoon
        feature="F07"
        description="Aqui vão aparecer seus treinos cadastrados, as atividades recentes e os indicadores de desempenho."
      />
    </>
  );
}
