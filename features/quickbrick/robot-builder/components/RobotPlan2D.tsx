"use client";

import { useRef } from "react";
import { RobotTop, SENSOR_COLOR } from "@/features/quickbrick/shared/components/stage/RobotArt";
import { SENSOR_LABEL, type RobotSensor, type RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotBounds } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { LIMITS } from "@/features/quickbrick/shared/lib/robot-core/spec";

const clampOffset = (v: number) => Math.max(LIMITS.offset[0], Math.min(LIMITS.offset[1], Math.round(v)));

/** Planta do robô com a frente para cima. Sensores se movem por arraste ou pelas setas. */
export default function RobotPlan2D({
  robot,
  selected,
  onSelect,
  onMove,
  onMoveStart,
  beams,
}: {
  robot: RobotSpec;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onMoveStart: () => void;
  beams: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const b = robotBounds(robot);
  // quadro múltiplo de 20 mm, com espaço para as cotas; muda pouco durante o arraste
  const half = Math.ceil((Math.max(-b.minX, b.maxX, -b.minY, b.maxY) + 45) / 20) * 20;
  const u = half / 150; // tamanho dos textos e alças acompanha o zoom

  /** tela → coordenadas do robô (x à direita, y para a frente) */
  function point(e: React.PointerEvent) {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: -p.y };
  }

  const lines = Array.from({ length: Math.floor((2 * half) / 20) + 1 }, (_, i) => -half + i * 20);

  return (
    <svg
      ref={svg}
      viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
      className="size-full touch-none select-none"
      role="group"
      aria-label={`Planta de ${robot.name}, vista de cima, com a frente para cima`}
      onPointerDown={() => onSelect(null)}
      onPointerMove={(e) => {
        const d = drag.current;
        const p = d && point(e);
        if (!d || !p) return;
        const x = clampOffset(p.x - d.dx);
        const y = clampOffset(p.y - d.dy);
        const s = robot.sensors.find((v) => v.id === d.id);
        if (!s || (s.x === x && s.y === y)) return;
        if (!d.moved) {
          onMoveStart();
          d.moved = true;
        }
        onMove(d.id, x, y);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <g strokeWidth={0.4 * u} className="stroke-base-content/15">
        {lines.map((v) => (
          <g key={v} strokeWidth={v % 100 === 0 ? 0.9 * u : undefined}>
            <line x1={v} x2={v} y1={-half} y2={half} />
            <line y1={v} y2={v} x1={-half} x2={half} />
          </g>
        ))}
      </g>
      <g transform="rotate(180)">
        <RobotTop robot={robot} beams={beams} highlight={selected} />
      </g>
      <Dims b={b} u={u} />
      {robot.sensors.map((s) => (
        <SensorHandle
          key={s.id}
          s={s}
          u={u}
          on={s.id === selected}
          onDown={(e) => {
            e.stopPropagation();
            const p = point(e);
            onSelect(s.id);
            if (p) drag.current = { id: s.id, dx: p.x - s.x, dy: p.y - s.y, moved: false };
            svg.current?.setPointerCapture(e.pointerId);
          }}
          onFocus={() => onSelect(s.id)}
          onKey={(e) => {
            const step = e.shiftKey ? 10 : 1;
            const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
            if (!d) return;
            e.preventDefault();
            e.stopPropagation();
            onMoveStart();
            onMove(s.id, clampOffset(s.x + d[0]), clampOffset(s.y + d[1]));
          }}
        />
      ))}
      <text x={0} y={-half + 9 * u} textAnchor="middle" fontSize={7 * u} fontWeight={700} className="fill-base-content/55">
        FRENTE
      </text>
    </svg>
  );
}

function Dims({ b, u }: { b: ReturnType<typeof robotBounds>; u: number }) {
  const y = -b.minY + 16 * u;
  const x = b.maxX + 16 * u;
  const cls = "stroke-base-content/50";
  const w = Math.round(b.maxX - b.minX);
  const l = Math.round(b.maxY - b.minY);
  return (
    <g strokeWidth={0.8 * u} fontSize={7.5 * u} fontWeight={600} pointerEvents="none">
      <path className={cls} fill="none" d={`M${b.minX} ${y - 3 * u}v${6 * u}M${b.minX} ${y}H${b.maxX}M${b.maxX} ${y - 3 * u}v${6 * u}`} />
      <text x={(b.minX + b.maxX) / 2} y={y + 10 * u} textAnchor="middle" className="fill-base-content">
        {`${w} mm`}
      </text>
      <path className={cls} fill="none" d={`M${x - 3 * u} ${-b.maxY}h${6 * u}M${x} ${-b.maxY}V${-b.minY}M${x - 3 * u} ${-b.minY}h${6 * u}`} />
      <text transform={`translate(${x + 10 * u} ${-(b.minY + b.maxY) / 2}) rotate(-90)`} textAnchor="middle" className="fill-base-content">
        {`${l} mm`}
      </text>
    </g>
  );
}

function SensorHandle({ s, u, on, onDown, onFocus, onKey }: { s: RobotSensor; u: number; on: boolean; onDown: (e: React.PointerEvent) => void; onFocus: () => void; onKey: (e: React.KeyboardEvent) => void }) {
  const r = 5 * u;
  return (
    <g
      transform={`translate(${s.x} ${-s.y})`}
      tabIndex={0}
      role="button"
      aria-pressed={on}
      aria-label={`${s.name || SENSOR_LABEL[s.kind]}: ${s.x} mm para a direita, ${s.y} mm para a frente. Use as setas para mover.`}
      className="cursor-move outline-none [&:focus-visible>circle:first-child]:stroke-base-content"
      onPointerDown={onDown}
      onFocus={onFocus}
      onKeyDown={onKey}
    >
      <circle r={r * 1.9} fill="transparent" strokeWidth={1.4 * u} stroke={on ? "#f59e0b" : "transparent"} />
      <circle r={r} fill={SENSOR_COLOR[s.kind]} stroke="#fff" strokeWidth={1.2 * u} />
      <text textAnchor="middle" y={2 * u} fontSize={5.6 * u} fontWeight={800} fill="#fff" pointerEvents="none">
        {SENSOR_LABEL[s.kind][0]}
      </text>
      {s.kind === "distance" && <path d={`M${-2 * u} ${-r - u}L0 ${-r - 5 * u}L${2 * u} ${-r - u}Z`} fill={SENSOR_COLOR.distance} transform={`rotate(${s.angle})`} />}
    </g>
  );
}
