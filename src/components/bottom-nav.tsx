"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ChartLine, Dumbbell, History, House, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/inicio", label: "Início", icon: House },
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
                "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                active ? "text-acid" : "text-stone hover:text-paper",
              )}
            >
              <Icon className="size-6" strokeWidth={active ? 2.5 : 2} aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
