"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Lista reordenável: segure a alça (⋮⋮) e arraste. Funciona com toque e mouse,
 * e pelo teclado (foco na alça + setas para cima/baixo). A nova ordem aparece
 * na hora e é salva em seguida; se der erro, volta para a ordem anterior.
 * Sem biblioteca: só eventos de ponteiro e transform.
 */

type Item = { id: string; node: ReactNode };

type Props = {
  items: Item[];
  /** Salva a nova ordem (ids na ordem final). */
  onReorder: (ids: string[]) => Promise<void>;
  /** Nome de cada item, para os avisos de leitor de tela. */
  labels: Record<string, string>;
  className?: string;
};

type HandleApi = {
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  dragging: boolean;
  label: string;
};

const ItemContext = createContext<HandleApi | null>(null);

type Drag = {
  id: string;
  from: number;
  to: number;
  startY: number;
  dy: number;
  /** Altura do item arrastado + espaço entre itens. */
  step: number;
  /** Centros verticais (na página) de cada item no início do arraste. */
  centers: number[];
  pointerId: number;
};

const EDGE = 96;

export function SortableList({ items, onReorder, labels, className }: Props) {
  const ids = items.map((item) => item.id);
  const serverKey = ids.join(",");
  const [order, setOrder] = useState(ids);
  const [lastServerKey, setLastServerKey] = useState(serverKey);
  // Lista nova do servidor (item adicionado, removido ou salvo): adota a ordem dele
  if (serverKey !== lastServerKey) {
    setLastServerKey(serverKey);
    setOrder(ids);
  }

  const [drag, setDrag] = useState<Drag | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const pointerY = useRef(0);
  const frame = useRef<number | null>(null);

  const byId = new Map(items.map((item) => [item.id, item]));
  const visibleOrder = order.filter((id) => byId.has(id));

  const commit = useCallback(
    (next: string[], previous: string[]) => {
      if (next.join(",") === previous.join(",")) return;
      setOrder(next);
      setError(null);
      startTransition(async () => {
        try {
          await onReorder(next);
        } catch {
          setOrder(previous);
          setError("Não foi possível salvar a nova ordem. Tente de novo.");
        }
      });
    },
    [onReorder],
  );

  const targetIndex = (state: Drag, dy: number) => {
    const center = state.centers[state.from] + dy;
    let to = state.from;
    state.centers.forEach((other, index) => {
      if (index < state.from && center < other) to = Math.min(to, index);
      if (index > state.from && center > other) to = Math.max(to, index);
    });
    return to;
  };

  // Laço de animação do arraste: só usa refs e setters, então pode rodar a partir
  // de qualquer renderização sem ficar desatualizado.
  function tick() {
    const state = dragRef.current;
    if (!state) return;
    // Rola a página perto das bordas (o menu inferior ocupa a parte de baixo)
    // (só depois que o dedo começou a se mexer, para não rolar ao apenas segurar)
    const y = pointerY.current;
    const bottomEdge = window.innerHeight - EDGE - 72;
    if (Math.abs(state.dy) > 8) {
      if (y < EDGE) window.scrollBy(0, -Math.ceil((EDGE - y) / 8));
      else if (y > bottomEdge) window.scrollBy(0, Math.ceil((y - bottomEdge) / 8));
    }

    const dy = y + window.scrollY - state.startY;
    const next = { ...state, dy, to: targetIndex(state, dy) };
    dragRef.current = next;
    setDrag(next);
    frame.current = requestAnimationFrame(tick);
  }

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  function start(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (event.button !== 0 || !listRef.current) return;
    event.preventDefault();
    const elements = [...listRef.current.children] as HTMLElement[];
    const rects = elements.map((element) => element.getBoundingClientRect());
    const from = visibleOrder.indexOf(id);
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
    const state: Drag = {
      id,
      from,
      to: from,
      startY: event.clientY + window.scrollY,
      dy: 0,
      step: rects[from].height + gap,
      centers: rects.map((rect) => rect.top + window.scrollY + rect.height / 2),
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerY.current = event.clientY;
    dragRef.current = state;
    setDrag(state);
    navigator.vibrate?.(10);
    frame.current = requestAnimationFrame(tick);
  }

  function move(event: PointerEvent<HTMLElement>) {
    if (dragRef.current?.pointerId === event.pointerId) pointerY.current = event.clientY;
  }

  function end(event: PointerEvent<HTMLElement>) {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    dragRef.current = null;
    setDrag(null);
    if (state.to !== state.from) {
      const next = [...visibleOrder];
      next.splice(state.to, 0, ...next.splice(state.from, 1));
      commit(next, visibleOrder);
      setAnnouncement(`${labels[state.id] ?? "Item"} movido para a posição ${state.to + 1} de ${next.length}.`);
    }
  }

  function keyMove(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    const delta = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    const from = visibleOrder.indexOf(id);
    const to = from + delta;
    if (to < 0 || to >= visibleOrder.length) return;
    const next = [...visibleOrder];
    next.splice(to, 0, ...next.splice(from, 1));
    commit(next, visibleOrder);
    setAnnouncement(`${labels[id] ?? "Item"} movido para a posição ${to + 1} de ${next.length}.`);
  }

  function offsetOf(index: number, id: string) {
    if (!drag) return 0;
    if (id === drag.id) return drag.dy;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -drag.step;
    if (drag.from > drag.to && index < drag.from && index >= drag.to) return drag.step;
    return 0;
  }

  return (
    <>
      <ol ref={listRef} className={cn("flex flex-col gap-3", className)}>
        {visibleOrder.map((id, index) => {
          const isDragged = drag?.id === id;
          const api: HandleApi = {
            onPointerDown: (event) => start(event, id),
            onKeyDown: (event) => keyMove(event, id),
            dragging: isDragged,
            label: labels[id] ?? "item",
          };
          return (
            <li
              key={id}
              // Para o arraste, os eventos de ponteiro chegam ao <li> (a alça os captura)
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              style={{ transform: `translateY(${offsetOf(index, id)}px)` }}
              className={cn(
                "relative",
                drag && !isDragged && "transition-transform duration-200 ease-out",
                isDragged && "z-20 scale-[1.02] shadow-2xl shadow-black/60",
              )}
            >
              <ItemContext.Provider value={api}>{byId.get(id)?.node}</ItemContext.Provider>
            </li>
          );
        })}
      </ol>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}

/** Alça para arrastar. Coloque dentro de um item de <SortableList>. */
export function DragHandle({ className }: { className?: string }) {
  const api = useContext(ItemContext);
  if (!api) return null;
  return (
    <button
      type="button"
      onPointerDown={api.onPointerDown}
      onKeyDown={api.onKeyDown}
      aria-label={`Reordenar ${api.label}. Segure e arraste, ou use as setas para cima e para baixo.`}
      className={cn(
        "flex size-11 shrink-0 touch-none cursor-grab items-center justify-center rounded-full text-stone select-none hover:text-paper focus-visible:outline-2 focus-visible:outline-acid active:cursor-grabbing",
        api.dragging && "text-acid",
        className,
      )}
    >
      <GripVertical className="size-5" aria-hidden />
    </button>
  );
}
