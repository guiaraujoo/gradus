import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Perfil" };

async function ProfileDetails() {
  const user = await getCurrentUser();
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <p className="text-xs uppercase tracking-wider text-stone">Nome</p>
        <p className="text-lg font-semibold">{user.name || "—"}</p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wider text-stone">E-mail</p>
        <p className="text-lg font-semibold break-all">{user.email}</p>
      </div>
      {user.role === "admin" ? (
        <span className="w-fit rounded-full bg-violet/20 px-3 py-1 text-xs font-semibold uppercase text-violet-soft">
          Administrador
        </span>
      ) : null}
    </Card>
  );
}

/** Só aparece para administradores (F14). */
async function AdminLink() {
  const user = await getCurrentUser();
  if (user.role !== "admin") return null;
  return (
    <Link href="/admin">
      <Card className="flex items-center gap-4 hover:bg-ink-line/40">
        <ShieldCheck className="size-7 text-violet-soft" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold">Área administrativa</p>
          <p className="text-sm text-stone">Catálogo de exercícios e máquinas</p>
        </div>
        <ChevronRight className="size-5 text-stone" aria-hidden />
      </Card>
    </Link>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader eyebrow="Sua conta" title="Perfil" />
      <Suspense fallback={<Card className="h-36 animate-pulse" />}>
        <ProfileDetails />
      </Suspense>
      <Suspense>
        <AdminLink />
      </Suspense>
      <form action={logout}>
        <Button type="submit" variant="secondary" className="w-full">
          Sair
        </Button>
      </form>
    </>
  );
}
