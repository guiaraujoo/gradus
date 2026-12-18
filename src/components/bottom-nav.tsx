"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ChartLine, Dumbbell, History, UserRound } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";

const items = [
  { href: "/inicio", label: "Início", icon: null },
  { href: "/treinos", label: "Treinos", icon: Dumbbell },
  { href: "/historico", label: "Histórico", icon: History },
  { href: "/evolucao", label: "Evolução", icon: ChartLine },
  { href: "/perfil", label: "Perfil", icon: UserRound },
] as const;

/**
 * Menu inferior. Ler a URL (usePathname) em rotas dinâmicas como
 * /treinos/[id] exige <Suspense>: o fallback é o mesmo menu sem destaque.
 */
export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-line bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <Suspense fallback={<NavItems pathname={null} />}>
        <ActiveNavItems />
      </Suspense>
    </nav>
  );
}

function ActiveNavItems() {
  return <NavItems pathname={usePathname()} />;
}

function NavItems({ pathname }: { pathname: string | null }) {
  return (
    <ul className="mx-auto grid max-w-md grid-cols-5">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                active ? "text-paper" : "text-stone hover:text-paper",
              )}
            >
              {active ? <span aria-hidden className="absolute top-0 h-1 w-8 rounded-b-full bg-acid" /> : null}
              {Icon ? (
                <Icon className="size-6" strokeWidth={active ? 2.5 : 2} aria-hidden />
              ) : (
                <LogoMark className={cn("h-6 w-auto", !active && "[&_path:last-child]:text-stone")} />
              )}
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
