import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Check, ChevronRight, KeyRound, LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { WEIGH_IN_DAYS, monthLabel } from "@/lib/dates";
import { getProfile, getProfileTotals } from "@/lib/data/profile";
import { ThemeSwitcher } from "./theme-switcher";
import { WeeklyGoalPicker } from "./weekly-goal";

export const metadata: Metadata = { title: "Perfil" };

const NOTICES: Record<string, string> = {
  dados: "Dados atualizados.",
  email: "E-mail confirmado e atualizado.",
  senha: "Senha alterada.",
};

export default function ProfilePage({ searchParams }: PageProps<"/perfil">) {
  return (
    <>
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent searchParams={searchParams} />
      </Suspense>
      <form action={logout}>
        <SubmitButton variant="secondary" className="w-full" pendingLabel="Saindo…">
          <LogOut className="size-4" aria-hidden />
          Sair da conta
        </SubmitButton>
      </form>
    </>
  );
}

function initials(name: string, email: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return email.charAt(0).toUpperCase() || "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

async function ProfileContent({ searchParams }: { searchParams: PageProps<"/perfil">["searchParams"] }) {
  const [query, profile, totals] = await Promise.all([searchParams, getProfile(), getProfileTotals()]);
  const notice = typeof query.aviso === "string" ? NOTICES[query.aviso] : undefined;
  const weekday = profile.weighInWeekday === null ? null : WEIGH_IN_DAYS[profile.weighInWeekday];

  return (
    <>
      {notice ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-acid">
          <Check className="size-4" aria-hidden />
          {notice}
        </p>
      ) : null}

      <header className="flex items-center gap-4">
        <span
          className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-acid font-display text-4xl text-ink"
          aria-hidden
        >
          {initials(profile.name, profile.email)}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">Sua conta</p>
          <h1 className="break-words font-display text-4xl uppercase leading-[0.9]">{profile.name || "Perfil"}</h1>
          <p className="text-sm text-stone">
            Membro desde {monthLabel(profile.createdAt).toLowerCase()}
            {profile.role === "admin" ? (
              <span className="ml-2 inline-block rounded-full bg-violet/20 px-2 py-0.5 text-[11px] font-semibold uppercase text-violet-soft">
                Admin
              </span>
            ) : null}
          </p>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-2">
        {[
          { label: "Treinos", value: totals.sessions, href: "/historico" },
          { label: "Cardios", value: totals.cardio, href: "/historico/cardio" },
          { label: "Pesagens", value: totals.weights, href: "/evolucao/peso" },
        ].map((stat) => (
          <Card key={stat.label} className="relative flex flex-col gap-1 p-3 hover:bg-ink-line/40">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-stone">
              <Link href={stat.href} className="after:absolute after:inset-0">
                {stat.label}
              </Link>
            </dt>
            <dd className="font-display text-3xl leading-none">{new Intl.NumberFormat("pt-BR").format(stat.value)}</dd>
          </Card>
        ))}
      </dl>

      <section aria-labelledby="conta-titulo" className="flex flex-col gap-3">
        <h2 id="conta-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Informações da conta
        </h2>
        <Card className="flex flex-col p-0">
          <SettingsRow
            href="/perfil/dados"
            icon={<UserRound className="size-5" aria-hidden />}
            label="Dados pessoais"
            value={profile.name || "—"}
            detail={weekday ? `Pesagem: ${weekday}` : "Pesagem sem dia fixo"}
          />
          <SettingsRow
            href="/perfil/email"
            icon={<Mail className="size-5" aria-hidden />}
            label="E-mail"
            value={profile.email}
          />
          <SettingsRow
            href="/perfil/senha"
            icon={<KeyRound className="size-5" aria-hidden />}
            label="Senha"
            value="Alterar senha"
          />
        </Card>
      </section>

      <section id="meta" aria-labelledby="meta-titulo" className="flex scroll-mt-6 flex-col gap-3">
        <h2 id="meta-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Meta semanal
        </h2>
        <WeeklyGoalPicker initial={profile.weeklyGoalDays} />
      </section>

      <section aria-labelledby="aparencia-titulo" className="flex flex-col gap-3">
        <h2 id="aparencia-titulo" className="text-sm font-semibold uppercase tracking-wider text-stone">
          Aparência
        </h2>
        <ThemeSwitcher />
        <p className="text-xs text-stone">Vale para este aparelho.</p>
      </section>

      {profile.role === "admin" ? (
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
      ) : null}
    </>
  );
}

function SettingsRow({
  href,
  icon,
  label,
  value,
  detail,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 border-b border-ink-line px-4 py-3.5 last:border-0 hover:bg-ink-line/40"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-stone">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium uppercase tracking-wider text-stone">{label}</span>
        <span className="line-clamp-2 break-words font-semibold">{value}</span>
        {detail ? <span className="block text-sm text-stone">{detail}</span> : null}
      </span>
      <ChevronRight className="size-5 shrink-0 text-stone" aria-hidden />
    </Link>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="flex items-center gap-4">
        <div className="size-20 animate-pulse rounded-2xl bg-ink-soft" />
        <div className="h-14 flex-1 animate-pulse rounded-xl bg-ink-soft" />
      </div>
      <div className="h-20 animate-pulse rounded-2xl bg-ink-soft" />
      <div className="h-56 animate-pulse rounded-2xl bg-ink-soft" />
    </div>
  );
}
