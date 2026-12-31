"use client";

import { cn } from "@robostage/stageui/lib";
import { ANCHORS, ControllerSvg } from "@/features/quickbrick/gamepad/components/ControllerSvg";
import { inputDef } from "@/features/quickbrick/gamepad/lib/layout";
import type { InputId, MappingEntry, PadFrame } from "@/features/quickbrick/gamepad/types";

/** De cima para baixo na ordem em que as linhas saem do controle, para não se cruzarem. */
const LEFT: InputId[] = ["lt", "lb", "back", "up", "left", "down", "right", "lstick", "ls"];
const RIGHT: InputId[] = ["rt", "rb", "start", "y", "b", "x", "a", "guide", "rstick", "rs"];
const { x: FX, y: FY } = { x: ANCHORS.y.x, y: ANCHORS.b.y };
const DX = ANCHORS.up.x;
/** Quem está atrás de outro botão contorna: a linha não passa por cima do vizinho. */
const VIA: Partial<Record<InputId, { x: number; y: number }>> = {
  start: { x: FX, y: ANCHORS.y.y - 27 },
  x: { x: (ANCHORS.b.x + FX) / 2, y: (FY + ANCHORS.a.y) / 2 },
  guide: { x: FX, y: ANCHORS.a.y + 27 },
  back: { x: DX, y: ANCHORS.up.y - 26 },
  right: { x: DX + 26, y: ANCHORS.down.y + 24 },
};
/** Raio de quem tem letra no meio: a linha para na borda. */
const EDGE: Partial<Record<InputId, number>> = { a: 18, b: 18, x: 18, y: 18, guide: 14, back: 16, start: 16 };
const W = 1100;
const H = 450;
const [OX, OY] = [230, 25];
const clip = (s: string) => (s.length > 25 ? `${s.slice(0, 24)}…` : s);

/**
 * O controle com cada ação escrita ao lado do botão. No celular sobra só o
 * controle, em tamanho de tocar: as ações ficam na lista logo abaixo.
 */
export function ControllerMap({ mapped, pad = null, selected = null, onSelect, title, className }: { mapped: Partial<Record<InputId, MappingEntry>>; pad?: PadFrame | null; selected?: InputId | null; onSelect?: (id: InputId) => void; title: string; className?: string }) {
  const side = (ids: InputId[], left: boolean) => {
    const items = ids.filter((id) => mapped[id]);
    const step = Math.min(58, (H - 50) / Math.max(1, items.length - 1));
    const top = (H - step * (items.length - 1)) / 2;
    return items.map((id, i) => {
      const y = top + i * step;
      const x = left ? 212 : W - 212;
      const on = selected === id;
      return (
        // O botão do desenho já é o controle acessível; o texto ao lado é atalho do mouse.
        <g key={id} onClick={onSelect && (() => onSelect(id))} className={cn(onSelect && "cursor-pointer")} aria-hidden>
          <polyline points={`${x},${y} ${left ? x + 14 : x - 14},${y} ${lead(id, { x: left ? x + 14 : x - 14, y })}`} fill="none" strokeWidth={on ? 2.4 : 1.4} className={cn("pointer-events-none", on ? "stroke-primary" : "stroke-base-content/45")} />
          <text x={left ? x - 7 : x + 7} y={y - 1} textAnchor={left ? "end" : "start"} fontSize={17} fontWeight={700} className={on ? "fill-primary" : "fill-base-content"}>
            {clip(mapped[id]!.action)}
          </text>
          <text x={left ? x - 7 : x + 7} y={y + 16} textAnchor={left ? "end" : "start"} fontSize={13} className="fill-base-content/80">
            {clip([inputDef(id).label, mapped[id]!.note].filter(Boolean).join(", "))}
          </text>
        </g>
      );
    });
  };
  const lead = (id: InputId, from: { x: number; y: number }) => {
    const a = ANCHORS[id];
    const via = VIA[id];
    const prev = via ? { x: OX + via.x, y: OY + via.y } : from;
    const end = { x: OX + a.x, y: OY + a.y };
    const d = Math.hypot(prev.x - end.x, prev.y - end.y) || 1;
    const k = (EDGE[id] ?? 0) / d;
    return [...(via ? [prev] : []), { x: end.x + (prev.x - end.x) * k, y: end.y + (prev.y - end.y) * k }].map((q) => `${q.x},${q.y}`).join(" ");
  };
  return (
    <div className={cn("overflow-hidden", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-sm:-ml-[35%] max-sm:w-[170%] max-sm:max-w-none print:ml-0 print:w-full" role={onSelect ? "group" : "img"} aria-label={title}>
        <g transform={`translate(${OX} ${OY})`}>
          <ControllerSvg pad={pad} mode={onSelect ? "map" : "static"} selected={selected} mapped={mapped} onSelectInput={onSelect} embedded />
        </g>
        <g className="max-sm:hidden print:block">
          {side(LEFT, true)}
          {side(RIGHT, false)}
        </g>
      </svg>
    </div>
  );
}
