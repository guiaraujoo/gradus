import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="hit-area -ml-1 inline-flex w-fit items-center gap-1 text-sm font-medium text-stone hover:text-paper"
    >
      <ChevronLeft className="size-4" aria-hidden />
      {label}
    </Link>
  );
}
