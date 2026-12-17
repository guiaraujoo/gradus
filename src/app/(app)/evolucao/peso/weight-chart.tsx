"use client";

import { useId, useMemo, useRef, useState } from "react";

export type ChartPoint = { date: string; weightKg: number };

const WIDTH = 340;
const HEIGHT = 200;
const PAD = { top: 16, right: 16, bottom: 28, left: 40 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

const kg = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Escala do eixo Y com números "redondos" (0,5 · 1 · 2 · 5 · 10 kg). */
function yScale(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  const step = [0.5, 1, 2, 5, 10, 20].find((candidate) => span / candidate <= 4) ?? 50;
  const lo = Math.floor((min - step * 0.25) / step) * step;
  const hi = Math.ceil((max + step * 0.25) / step) * step;
  const ticks: number[] = [];
  for (let value = lo; value <= hi + 1e-9; value += step) ticks.push(Math.round(value * 10) / 10);
  return { lo, hi, ticks };
}

/**
 * Evolução do peso corporal (F13). Uma série só: sem legenda, linha de 2px,
 * grade discreta, valor atual marcado na ponta e dica ao tocar/passar o dedo.
 * A lista de pesagens abaixo do gráfico é a versão em tabela.
 */
export function WeightChart({ points }: { points: ChartPoint[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();

  const chart = useMemo(() => {
    const { lo, hi, ticks } = yScale(points.map((point) => point.weightKg));
    const t0 = time(points[0].date);
    const t1 = time(points[points.length - 1].date);
    const x = (date: string) => PAD.left + (t1 === t0 ? PLOT_W / 2 : ((time(date) - t0) / (t1 - t0)) * PLOT_W);
    const y = (value: number) => PAD.top + (1 - (value - lo) / (hi - lo)) * PLOT_H;
    const coords = points.map((point) => ({ ...point, cx: x(point.date), cy: y(point.weightKg) }));
    const path = coords.map((c, index) => `${index === 0 ? "M" : "L"}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(" ");
    return { ticks, y, coords, path };
  }, [points]);

  const first = points[0];
  const last = points[points.length - 1];
  const lastCoord = chart.coords[chart.coords.length - 1];
  const focus = active === null ? null : chart.coords[active];

  function pick(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * WIDTH;
    let nearest = 0;
    chart.coords.forEach((c, index) => {
      if (Math.abs(c.cx - svgX) < Math.abs(chart.coords[nearest].cx - svgX)) nearest = index;
    });
    setActive(nearest);
  }

  return (
    <figure className="relative flex flex-col gap-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full touch-pan-y select-none rounded-lg focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acid"
        role="img"
        aria-labelledby={titleId}
        tabIndex={0}
        onPointerMove={(event) => pick(event.clientX)}
        onPointerDown={(event) => pick(event.clientX)}
        // No toque, o dedo "sai" do gráfico ao soltar: a dica fica até tocar fora
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setActive(null);
        }}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            const step = event.key === "ArrowLeft" ? -1 : 1;
            setActive((current) =>
              Math.min(points.length - 1, Math.max(0, (current ?? points.length - 1) + (current === null ? 0 : step))),
            );
          }
        }}
      >
        <title id={titleId}>
          {`Peso corporal: ${kg.format(first.weightKg)} kg em ${fullDate.format(time(first.date))} e ${kg.format(last.weightKg)} kg em ${fullDate.format(time(last.date))}.`}
        </title>

        {/* Grade e eixo Y */}
        {chart.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={chart.y(tick)}
              y2={chart.y(tick)}
              className="stroke-ink-line"
              strokeWidth={1}
            />
            <text x={PAD.left - 8} y={chart.y(tick)} dy="0.32em" textAnchor="end" className="fill-stone text-[10px]">
              {kg.format(tick)}
            </text>
          </g>
        ))}

        {/* Eixo X: primeira e última data */}
        <text x={PAD.left} y={HEIGHT - 8} textAnchor="start" className="fill-stone text-[10px]">
          {dayMonth.format(time(first.date))}
        </text>
        {points.length > 1 ? (
          <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-stone text-[10px]">
            {dayMonth.format(time(last.date))}
          </text>
        ) : null}

        <path d={chart.path} fill="none" className="stroke-acid" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {/* Valor atual, marcado na ponta da linha */}
        <circle cx={lastCoord.cx} cy={lastCoord.cy} r={5} className="fill-acid stroke-ink-soft" strokeWidth={2} />

        {focus ? (
          <g aria-hidden>
            <line x1={focus.cx} x2={focus.cx} y1={PAD.top} y2={PAD.top + PLOT_H} className="stroke-stone" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={focus.cx} cy={focus.cy} r={5} className="fill-paper stroke-ink-soft" strokeWidth={2} />
          </g>
        ) : null}
      </svg>

      {focus ? (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-paper px-2.5 py-1.5 text-center text-ink shadow-lg"
          style={{ left: `${Math.min(85, Math.max(15, (focus.cx / WIDTH) * 100))}%` }}
          role="status"
        >
          <span className="block font-display text-lg leading-none">{kg.format(focus.weightKg)} kg</span>
          <span className="block text-[11px] font-medium">{fullDate.format(time(focus.date))}</span>
        </div>
      ) : null}
      <figcaption className="sr-only">Toque ou passe o dedo no gráfico para ver cada pesagem.</figcaption>
    </figure>
  );
}
