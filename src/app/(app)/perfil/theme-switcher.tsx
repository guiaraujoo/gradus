"use client";

import { useEffect, useState } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { readTheme, setTheme, type ThemeChoice } from "@/components/theme-script";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemeChoice; label: string; detail: string; icon: typeof Sun }[] = [
  { value: "escuro", label: "Escuro", detail: "Padrão", icon: Moon },
  { value: "claro", label: "Claro", detail: "Fundo claro", icon: Sun },
];

/** Escolha do tema de cores. Vale para este aparelho e muda na hora. */
export function ThemeSwitcher() {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);

  // O tema fica no aparelho (localStorage): só dá para ler depois de montar
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(readTheme());
  }, []);

  function choose(value: ThemeChoice) {
    setChoice(value);
    setTheme(value);
  }

  return (
    <div role="radiogroup" aria-label="Tema de cores" className="grid grid-cols-2 gap-2">
      {OPTIONS.map(({ value, label, detail, icon: Icon }) => {
        const selected = choice === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(value)}
            className={cn(
              "flex items-center gap-3 rounded-2xl bg-ink-soft p-4 text-left ring-1 transition-colors",
              selected ? "ring-2 ring-acid" : "ring-ink-line hover:bg-ink-line/40",
            )}
          >
            {/* Miniatura do tema: sempre nas cores dele, nos dois modos */}
            <span
              aria-hidden
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1",
                value === "escuro" ? "bg-night text-[#f1efe8] ring-[#2e2e2c]" : "bg-[#f1efe8] text-night ring-[#dedad0]",
              )}
            >
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{label}</span>
              <span className="block text-sm text-stone">{detail}</span>
            </span>
            {selected ? <Check className="size-5 shrink-0 text-acid" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}
