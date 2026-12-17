import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Cog, Dumbbell } from "lucide-react";
import { AdminBadge } from "@/components/admin-badge";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getAdminExercises, getAdminMachines } from "@/lib/data/catalog-admin";

export const metadata: Metadata = { title: "Administração" };

export default function AdminPage() {
  return (
    <>
      <BackLink href="/perfil" label="Perfil" />
      <PageHeader eyebrow="Área restrita" title="Admin">
        <p className="text-stone">Gerencie o catálogo usado por todos os usuários.</p>
      </PageHeader>
      <Suspense fallback={<Card className="h-48 animate-pulse" />}>
        <AdminHub />
      </Suspense>
    </>
  );
}

async function AdminHub() {
  const [exercises, machines] = await Promise.all([getAdminExercises(), getAdminMachines()]);
  const active = exercises.filter((exercise) => !exercise.archived).length;
  const archived = exercises.length - active;

  const sections = [
    {
      href: "/admin/exercicios",
      icon: Dumbbell,
      title: "Exercícios",
      detail: `${active} no catálogo${archived ? ` · ${archived} arquivados` : ""}`,
    },
    {
      href: "/admin/maquinas",
      icon: Cog,
      title: "Máquinas",
      detail: `${machines.length} cadastradas`,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <AdminBadge />
      {sections.map(({ href, icon: Icon, title, detail }) => (
        <Link key={href} href={href}>
          <Card className="flex items-center gap-4 hover:bg-ink-line/40">
            <Icon className="size-8 text-acid" aria-hidden />
            <div className="flex-1">
              <p className="font-display text-2xl uppercase leading-none">{title}</p>
              <p className="text-sm text-stone">{detail}</p>
            </div>
            <ChevronRight className="size-5 text-stone" aria-hidden />
          </Card>
        </Link>
      ))}
    </div>
  );
}
