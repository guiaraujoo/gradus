import type { Metadata } from "next";
import { Suspense } from "react";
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

export default function ProfilePage() {
  return (
    <>
      <PageHeader eyebrow="Sua conta" title="Perfil" />
      <Suspense fallback={<Card className="h-36 animate-pulse" />}>
        <ProfileDetails />
      </Suspense>
      <form action={logout}>
        <Button type="submit" variant="secondary" className="w-full">
          Sair
        </Button>
      </form>
    </>
  );
}
