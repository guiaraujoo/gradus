import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-ink-soft p-5 ring-1 ring-ink-line", className)} {...props} />;
}
