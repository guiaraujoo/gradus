import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-xl bg-ink-soft px-4 py-3 text-base text-paper ring-1 ring-ink-line placeholder:text-stone focus:outline-none focus:ring-2 focus:ring-acid aria-invalid:ring-danger",
        className,
      )}
      {...props}
    />
  );
}
