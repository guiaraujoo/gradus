import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getProfile } from "@/lib/data/profile";
import { ProfileDataForm } from "../profile-forms";

export const metadata: Metadata = { title: "Dados pessoais" };

export default function ProfileDataPage() {
  return (
    <>
      <BackLink href="/perfil" label="Perfil" />
      <PageHeader eyebrow="Sua conta" title="Dados pessoais" />
      <Suspense fallback={<Card className="h-64 animate-pulse" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const profile = await getProfile();
  return (
    <Card>
      <ProfileDataForm name={profile.name} weekdays={profile.weighInWeekdays} />
    </Card>
  );
}
