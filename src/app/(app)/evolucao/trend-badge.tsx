import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { Trend } from "@/lib/data/progress";
import { cn } from "@/lib/utils";

const styles: Record<Trend, { icon: typeof Minus; className: string; label: string }> = {
  up: { icon: ArrowUpRight, className: "bg-acid/15 text-acid", label: "subiu" },
  down: { icon: ArrowDownRight, className: "bg-danger/15 text-danger", label: "caiu" },
  same: { icon: Minus, className: "bg-ink-line text-stone", label: "manteve" },
};

/** Seta e texto, nunca só cor. */
export function TrendBadge({ trend, children, className }: { trend: Trend; children: React.ReactNode; className?: string }) {
  const { icon: Icon, className: color, label } = styles[trend];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold",
        color,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}

export function trendOf(delta: number): Trend {
  return delta > 0 ? "up" : delta < 0 ? "down" : "same";
}
