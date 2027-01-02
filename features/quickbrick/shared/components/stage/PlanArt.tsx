"use client";

/**
 * Desenho da planta do palco (vista superior, em mm), compartilhado pelo editor 2D do
 * StageMap, pelo palco 2D do StageMotion, pelas miniaturas, exportações e pela textura
 * do piso no 3D. Só desenha — interações ficam nos editores.
 */
import { memo, useMemo } from "react";
import { RobotTop } from "@/features/quickbrick/shared/components/stage/RobotArt";
import { CellArt } from "@/features/quickbrick/arena-builder/components/TileSvg";
import type { StageMarking, StageObject, StageSpec, StartPosition } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { buildPiece, topView, type PieceInput } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { isZone } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";

export const pathD = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

export function smoothD(pts: { x: number; y: number }[]) {
  if (pts.length < 3) return pathD(pts);
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const l = pts[pts.length - 1];
  return `${d} L${l.x.toFixed(1)} ${l.y.toFixed(1)}`;
}

export function MarkingShape({ m }: { m: StageMarking }) {
  const [a, b] = m.points;
  const label = (x: number, y: number, anchor: "start" | "middle" = "start") =>
    m.label ? (
      <text x={x} y={y} fontSize={Math.max(40, m.width * 1.6)} fontWeight="600" fill={m.color} textAnchor={anchor}>
        {m.label}
      </text>
    ) : null;
  switch (m.kind) {
    case "tape":
      return (
        <g>
          <path d={pathD(m.points)} fill="none" stroke={m.color} strokeWidth={m.width} strokeLinejoin="round" />
          {label(a.x + 20, a.y - m.width / 2 - 20)}
        </g>
      );
    case "rect": {
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      return (
        <g>
          <rect x={x} y={y} width={Math.abs(a.x - b.x)} height={Math.abs(a.y - b.y)} fill={`${m.color}26`} stroke={m.color} strokeWidth={m.width} />
          {label(x + 30, y + 70)}
        </g>
      );
    }
    case "circle":
      return (
        <g>
          <circle cx={a.x} cy={a.y} r={Math.hypot(a.x - b.x, a.y - b.y)} fill={`${m.color}26`} stroke={m.color} strokeWidth={m.width} />
          {label(a.x, a.y + 20, "middle")}
        </g>
      );
    case "cross": {
      const s = 60;
      return (
        <g>
          <path d={`M${a.x - s} ${a.y - s}L${a.x + s} ${a.y + s}M${a.x + s} ${a.y - s}L${a.x - s} ${a.y + s}`} fill="none" stroke={m.color} strokeWidth={m.width} strokeLinecap="square" />
          {label(a.x, a.y + s + 60, "middle")}
        </g>
      );
    }
    case "text":
      return (
        <text x={a.x} y={a.y} fontSize={m.width} fontWeight="700" fill={m.color}>
          {m.label || "Texto"}
        </text>
      );
  }
}

/** partes de uma peça vistas de cima, centradas em (0, 0) */
export const PieceTop = memo(function PieceTop({ id, kind, w, d, h, thickness, color, material, texture }: Omit<PieceInput, "scale">) {
  const shapes = useMemo(() => topView(buildPiece({ id, kind, w, d, h, thickness, scale: 1, color, material, texture }).parts), [id, kind, w, d, h, thickness, color, material, texture]);
  const line = Math.min(4, Math.min(w, d) / 30);
  return shapes.map((s, i) => s.line ? <polyline key={i} points={s.points.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={s.line} strokeLinejoin="round" /> : <polygon key={i} points={s.points.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ")} fill={s.color} stroke="#0f172a" strokeOpacity=".45" strokeWidth={line} strokeLinejoin="round" />);
});

/** objeto do palco visto de cima: as mesmas partes do 3D */
export function ObjectTop({ o, selected = false, label = true }: { o: StageObject; selected?: boolean; label?: boolean }) {
  const { w, d, h } = objectSize(o);
  const zone = isZone(o.kind);
  const solid = zone || o.kind === "model";
  const round = o.collision === "cylinder" && solid;
  const fill = zone ? `${o.color}2e` : solid ? o.color : "transparent";
  const stroke = selected ? "#0ea5e9" : zone ? o.color : solid ? "#0f172a" : "transparent";
  const sw = selected ? 14 : zone ? 10 : 6;
  return (
    <g transform={`translate(${o.x} ${o.y}) rotate(${o.rot})`} opacity={o.visible ? 1 : 0.3}>
      {!solid && <PieceTop id={o.id} kind={o.kind} w={w} d={d} h={h} thickness={o.thickness * o.scale} color={o.color} material={o.material} texture={o.texture} />}
      {round ? (
        <ellipse rx={w / 2} ry={d / 2} fill={fill} stroke={stroke} strokeWidth={sw} />
      ) : (
        <rect x={-w / 2} y={-d / 2} width={w} height={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={zone ? "40 25" : undefined} />
      )}
      {o.kind === "ramp" && <path d={`M0 ${d / 2 - 30}L0 ${-d / 2 + 30}M-40 ${-d / 2 + 90}L0 ${-d / 2 + 30}L40 ${-d / 2 + 90}`} stroke="#f8fafc" strokeWidth="10" fill="none" />}
      {label && (
        <text
          y={25}
          textAnchor="middle"
          fontSize={Math.max(55, Math.min(90, Math.min(w, d) * 0.25))}
          fontWeight="700"
          fill={zone ? o.color : "#f8fafc"}
          stroke={zone ? "none" : "#0f172a"}
          strokeWidth={zone ? 0 : 14}
          paintOrder="stroke"
          transform={`rotate(${-o.rot})`}
        >
          {o.name}
        </text>
      )}
    </g>
  );
}

export function StartMark({ s }: { s: StartPosition }) {
  const r = s.size / 2;
  const robot = s.kind === "robot" ? s.robot : null;
  return (
    <g transform={`translate(${s.x} ${s.y}) rotate(${s.angle})`}>
      <circle r={r} fill={`${s.color}22`} stroke={s.color} strokeWidth="10" strokeDasharray="30 20" />
      {robot ? <RobotTop robot={robot} /> : <path d={`M${-r * 0.4} ${r * 0.1}L0 ${r * 0.75}L${r * 0.4} ${r * 0.1}`} fill={s.color} />}
      <text y={-r - 30} textAnchor="middle" fontSize="70" fontWeight="700" fill={s.color} transform={`rotate(${-s.angle})`}>
        {s.label}
      </text>
    </g>
  );
}

export interface PlanFloorOptions {
  grid?: boolean;
  /** zonas desenhadas no piso (padrão: sim) */
  zones?: boolean;
  /** nomes nos ladrilhos (padrão: sim); no 3D da arena o piso é o de verdade, sem eles */
  tileLabels?: boolean;
  layerFilter?: (layerId: string) => boolean;
}

/**
 * Piso: cor, quadrícula, pista, áreas, marcações, desenhos e fita de borda.
 * Sem margens: o viewBox de quem usa deve começar em (0,0) para virar textura.
 */
export function PlanFloor({ spec, options = {} }: { spec: StageSpec; options?: PlanFloorOptions }) {
  const W = spec.stage.width;
  const D = spec.stage.depth;
  const show = options.layerFilter ?? ((id: string) => spec.layers.find((l) => l.id === id)?.visible !== false);
  const bt = spec.floor.borderTape;
  return (
    <g>
      <rect x="0" y="0" width={W} height={D} fill={spec.floor.color} />
      {options.grid && (
        <g stroke="#94a3b8" strokeOpacity=".35" strokeWidth="3">
          {Array.from({ length: Math.floor(W / 300) + 1 }, (_, i) => (
            <line key={`v${i}`} x1={i * 300} y1="0" x2={i * 300} y2={D} />
          ))}
          {Array.from({ length: Math.floor(D / 300) + 1 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 300} x2={W} y2={i * 300} />
          ))}
          <g strokeOpacity=".55" strokeDasharray="30 20" strokeWidth="5" stroke="#64748b">
            {Array.from({ length: Math.floor(W / 900) + 1 }, (_, i) => (
              <line key={`pv${i}`} x1={i * 900} y1="0" x2={i * 900} y2={D} />
            ))}
            {Array.from({ length: Math.floor(D / 900) + 1 }, (_, i) => (
              <line key={`ph${i}`} x1="0" y1={i * 900} x2={W} y2={i * 900} />
            ))}
          </g>
        </g>
      )}
      {(options.zones ?? true) &&
        spec.objects
          .filter((o) => isZone(o.kind) && o.visible && show(o.layerId))
          .map((o) => <ObjectTop key={o.id} o={o} />)}
      {spec.trackVisible && show("layer-floor") && (
        <g transform="scale(10)">
          {spec.track.boards
            .filter((b) => b.tiles.some((t) => t.shape !== "empty"))
            .map((b) => (
              <g key={b.id} transform={`translate(${b.col * 30} ${b.row * 30})`}>
                {b.tiles.map((tl, i) =>
                  tl.shape === "empty" ? null : (
                    <g key={i} transform={`translate(${(i % 3) * 30} ${Math.floor(i / 3) * 30})`}>
                      <CellArt tile={tl} labels={options.tileLabels} />
                    </g>
                  ),
                )}
              </g>
            ))}
        </g>
      )}
      {spec.markings.filter((m) => show(m.layerId)).map((m) => <MarkingShape key={m.id} m={m} />)}
      {spec.drawings
        .filter((d) => show(d.layerId))
        .map((d) => (
          <path key={d.id} d={smoothD(d.points)} fill="none" stroke={d.color} strokeWidth={d.width} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      {bt > 0 && <rect x={bt / 2} y={bt / 2} width={W - bt} height={D - bt} fill="none" stroke={spec.floor.borderColor} strokeWidth={bt} />}
    </g>
  );
}
