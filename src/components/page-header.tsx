import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-acid">{eyebrow}</p>
      ) : null}
      <h1 className="font-display text-5xl uppercase leading-[0.9]">{title}</h1>
      {children}
    </header>
  );
}
