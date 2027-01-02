"use client";

import { useMemo, useRef, useState } from "react";
import { Segmented } from "@robostage/stageui";
import { placeParts, snapStep, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";

export type PlanView = "top" | "front" | "side";
const VIEWS: { value: PlanView; label: string }[] = [
  { value: "top", label: "De cima" },
  { value: "front", label: "De frente" },
  { value: "side", label: "De lado" },
];
/** eixos do robô na horizontal e na vertical de cada vista */
const AXES = { top: ["x", "y"], front: ["x", "z"], side: ["y", "z"] } as const;
const NUM = { x: 0, y: 1, z: 2 } as const;

/**
 * Montagem peça a peça em três vistas. A peça se move por arraste ou pelas
 * setas, na grade dela (meio módulo no LEGO, 1 mm no resto).
 */
export default function PartsPlan2D({
  robot,
  selected,
  onSelect,
  onMove,
  onMoveStart,
}: {
  robot: RobotSpec;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, q: Partial<RobotPart>) => void;
  onMoveStart: () => void;
}) {
  const [view, setView] = useState<PlanView>("top");
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; du: number; dv: number; moved: boolean } | null>(null);
  const [h, v] = AXES[view];
  const placed = useMemo(() => placeParts(robot.parts), [robot.parts]);
  // a peça mais perto de quem olha é desenhada por último
  const depth = ({ top: "z", front: "y", side: "x" } as const)[view];
  const ordered = useMemo(() => [...placed].sort((a, b) => a.center[depth] - b.center[depth]), [placed, depth]);

  const reach = Math.max(70, ...placed.flatMap((p) => [h, v].map((k) => Math.abs(p.center[k]) + p.box[NUM[k]] / 2)));
  const half = Math.ceil((reach + 36) / 40) * 40;
  const u = half / 150;
  // nas vistas de pé, o chão fica perto da base do quadro
  const top = view === "top" ? -half : -half * 1.6;

  function point(e: React.PointerEvent) {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { u: p.x, v: -p.y };
  }
  /** centro da peça na vista → posição guardada (no eixo z, a base) */
  const toPart = (p: Placed, cu: number, cv: number): Partial<RobotPart> => {
    const step = snapStep(p.def);
    const snap = (n: number) => Math.round(n / step) * step;
    return { [h]: snap(cu), [v]: v === "z" ? Math.max(0, snap(cv - p.box[2] / 2)) : snap(cv) };
  };

  const grid = Array.from({ length: Math.floor((2 * half) / 8) + 1 }, (_, i) => -half + i * 8);
  return (
    <div className="relative size-full">
      <svg
        ref={svg}
        viewBox={`${-half} ${top} ${2 * half} ${2 * half}`}
        className="size-full touch-none select-none"
        role="group"
        aria-label={`Peças de ${robot.name}, vista ${VIEWS.find((x) => x.value === view)!.label.toLowerCase()}`}
        onPointerDown={() => onSelect(null)}
        onPointerMove={(e) => {
          const d = drag.current;
          const q = d && point(e);
          const p = d && placed.find((x) => x.part.id === d.id);
          if (!d || !q || !p) return;
          const next = toPart(p, q.u - d.du, q.v - d.dv);
          if (Object.entries(next).every(([k, n]) => p.part[k as "x"] === n)) return;
          if (!d.moved) {
            onMoveStart();
            d.moved = true;
          }
          onMove(d.id, next);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <g className="stroke-base-content/10" strokeWidth={0.3 * u}>
          {grid.map((n) => (
            <path key={n} d={`M${n} ${top}v${2 * half}M${-half} ${n}h${2 * half}`} strokeWidth={n % 40 === 0 ? 0.7 * u : undefined} />
          ))}
        </g>
        {v === "z" && <path d={`M${-half} 0h${2 * half}`} className="stroke-base-content/60" strokeWidth={1.4 * u} />}
        {ordered.map((p, i) => (
          <PartShape
            key={p.part.id}
            p={p}
            h={h}
            v={v}
            u={u}
            on={p.part.id === selected}
            // o nome só aparece se nenhuma peça desenhada depois cobre o meio desta
            named={!ordered.slice(i + 1).some((q) => [h, v].every((k) => Math.abs(q.center[k] - p.center[k]) < q.box[NUM[k]] / 2 + 6))}
            onDown={(e) => {
              e.stopPropagation();
              const q = point(e);
              onSelect(p.part.id);
              if (q) drag.current = { id: p.part.id, du: q.u - p.center[h], dv: q.v - p.center[v], moved: false };
              svg.current?.setPointerCapture(e.pointerId);
            }}
            onFocus={() => onSelect(p.part.id)}
            onKey={(e) => {
              const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
              if (!d) return;
              e.preventDefault();
              e.stopPropagation();
              const step = snapStep(p.def) * (e.shiftKey ? 4 : 1);
              onMoveStart();
              onMove(p.part.id, toPart(p, p.center[h] + d[0] * step, p.center[v] + d[1] * step));
            }}
          />
        ))}
        <text x={view === "side" ? half - 6 * u : 0} y={top + 24 * u} textAnchor={view === "side" ? "end" : "middle"} fontSize={7 * u} fontWeight={700} className="fill-base-content/55">
          {view === "front" ? "VISTA DA FRENTE" : view === "side" ? "FRENTE →" : "FRENTE"}
        </text>
      </svg>
      <Segmented<PlanView> className="absolute left-2 top-2" size="xs" label="Vista das peças" value={view} onChange={setView} options={VIEWS} />
    </div>
  );
}

function PartShape({
  p,
  h,
  v,
  u,
  on,
  named,
  onDown,
  onFocus,
  onKey,
}: {
  p: Placed;
  h: "x" | "y";
  v: "y" | "z";
  u: number;
  on: boolean;
  named: boolean;
  onDown: (e: React.PointerEvent) => void;
  onFocus: () => void;
  onKey: (e: React.KeyboardEvent) => void;
}) {
  const [w, t] = [p.box[NUM[h]], p.box[NUM[v]]];
  const [x, y] = [p.center[h] - w / 2, -p.center[v] - t / 2];
  const name = p.part.name || p.def.name;
  const round = (p.def.wheel || p.def.look === "gear") && Math.abs(w - t) < 1;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={`${name}: ${Math.round(p.part.x)} mm para a direita, ${Math.round(p.part.y)} para a frente, a ${Math.round(p.part.z)} do chão. Use as setas para mover.`}
      className="cursor-move outline-none [&:focus-visible>rect]:stroke-primary"
      onPointerDown={onDown}
      onFocus={onFocus}
      onKeyDown={onKey}
    >
      <title>{name}</title>
      <rect x={x} y={y} width={w} height={t} rx={round ? w / 2 : Math.min(3, w / 4, t / 4)} fill={p.part.color ?? p.def.color} fillOpacity={on ? 0.95 : 0.78} stroke={on ? "#f59e0b" : "#0f172a"} strokeWidth={(on ? 2 : 0.6) * u} />
      {named && Math.min(w, t) > 14 * u && w > name.length * 3 * u && (
        <text x={p.center[h]} y={-p.center[v] + 2 * u} textAnchor="middle" fontSize={5.4 * u} fontWeight={700} fill="#fff" stroke="#0f172a" strokeWidth={1.4 * u} paintOrder="stroke" pointerEvents="none">
          {name}
        </text>
      )}
    </g>
  );
}
