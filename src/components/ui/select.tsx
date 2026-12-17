import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-12 w-full appearance-none rounded-xl bg-ink-soft pl-4 pr-10 text-base text-paper ring-1 ring-ink-line focus:outline-none focus:ring-2 focus:ring-acid aria-invalid:ring-danger",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-stone" aria-hidden />
    </div>
  );
}
