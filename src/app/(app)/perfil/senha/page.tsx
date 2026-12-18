import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { PasswordForm } from "../profile-forms";

export const metadata: Metadata = { title: "Alterar senha" };

export default function PasswordPage() {
  return (
    <>
      <BackLink href="/perfil" label="Perfil" />
      <PageHeader eyebrow="Sua conta" title="Senha" />
      <Card>
        <PasswordForm />
      </Card>
    </>
  );
}
