import Link from "next/link";
import { PERIODS, type Period } from "@/lib/data/progress";
import { cn } from "@/lib/utils";

/** 30 dias · 90 dias · 1 ano · Tudo (parâmetro ?periodo=). */
export function PeriodTabs({ basePath, active }: { basePath: string; active: Period }) {
  return (
    <nav aria-label="Período" className="grid grid-cols-4 gap-1 rounded-xl bg-ink-soft p-1 ring-1 ring-ink-line">
      {PERIODS.map((period) => (
        <Link
          key={period.value}
          href={`${basePath}?periodo=${period.value}`}
          scroll={false}
          aria-current={period.value === active ? "page" : undefined}
          className={cn(
            "flex h-9 items-center justify-center rounded-lg text-sm font-semibold transition-colors",
            period.value === active ? "bg-acid text-ink" : "text-stone hover:text-paper",
          )}
        >
          {period.label}
        </Link>
      ))}
    </nav>
  );
}
