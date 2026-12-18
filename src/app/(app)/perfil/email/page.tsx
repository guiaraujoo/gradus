import type { Metadata } from "next";
import { Suspense } from "react";
import { Clock } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { getPendingEmail } from "@/lib/data/profile";
import { EmailForm } from "../profile-forms";

export const metadata: Metadata = { title: "Alterar e-mail" };

export default function EmailPage() {
  return (
    <>
      <BackLink href="/perfil" label="Perfil" />
      <PageHeader eyebrow="Sua conta" title="E-mail" />
      <Suspense fallback={<Card className="h-72 animate-pulse" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const [user, pending] = await Promise.all([getCurrentUser(), getPendingEmail()]);
  return (
    <>
      <Card className="flex flex-col gap-1">
        <p className="text-[11px] font-medium uppercase tracking-wider text-stone">E-mail atual</p>
        <p className="break-all text-lg font-semibold">{user.email}</p>
        {pending ? (
          <p className="mt-2 flex gap-2 text-sm text-stone">
            <Clock className="mt-0.5 size-4 shrink-0 text-violet-soft" aria-hidden />
            <span>
              Aguardando confirmação de <span className="font-semibold text-paper [overflow-wrap:anywhere]">{pending}</span>. Abra o link
              que enviamos para concluir a troca.
            </span>
          </p>
        ) : null}
      </Card>
      <Card className="flex flex-col gap-4">
        <p className="text-sm text-stone">
          Enviaremos um link de confirmação para o novo endereço. Até você abrir o link, continue entrando com o e-mail
          atual.
        </p>
        <EmailForm />
      </Card>
    </>
  );
}
