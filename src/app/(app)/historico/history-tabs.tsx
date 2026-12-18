import Link from "next/link";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "sessoes", href: "/historico", label: "Sessões" },
  { key: "exercicios", href: "/historico/exercicios", label: "Exercícios" },
  { key: "cardio", href: "/historico/cardio", label: "Cardio" },
] as const;

/** Alterna entre o histórico por sessão, por exercício (F05) e o de cardio (F12). */
export function HistoryTabs({ active }: { active: (typeof tabs)[number]["key"] }) {
  return (
    <nav aria-label="Ver histórico por" className="grid grid-cols-3 gap-1 rounded-xl bg-ink-soft p-1 ring-1 ring-ink-line">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "flex h-10 items-center justify-center rounded-lg text-sm font-semibold transition-colors",
            tab.key === active ? "bg-acid text-ink" : "text-stone hover:text-paper",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
