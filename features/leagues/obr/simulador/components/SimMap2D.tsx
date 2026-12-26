"use client";

import { useMemo } from "react";
import { RoomFloor } from "@/features/quickbrick/arena-builder/components/ArenaScene";
import { CellArt, SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { roomH, roomW, WALL_T } from "@/features/quickbrick/arena-builder/lib/rescue";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { RobotTop } from "@/features/quickbrick/shared/components/stage/RobotArt";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { useSim, type SimStore } from "../hooks/useSimulation";

/** Arena vista de cima, em mm: leve o bastante para celular e sem WebGL. */
export default function SimMap2D({ arena, robot, store }: { arena: Project; robot: RobotSpec; store: SimStore }) {
  const stage = useMemo(() => arenaToStage(arena), [arena]);
  const frame = useSim(store, (s) => s.frame);
  const trail = useSim(store, (s) => s.trail, 120);
  const { width, depth } = stage.spec.stage;
  const o = stage.origin;

  const floor = useMemo(
    () => (
      <g transform={`scale(10) translate(${-o.col * 30} ${-o.row * 30})`}>
        {stage.hasRoom && (
          <g transform={`translate(${arena.roomPos.col * 30} ${arena.roomPos.row * 30})`}>
            <rect x={-WALL_T} y={-WALL_T} width={roomW(arena.rescue) + 2 * WALL_T} height={roomH(arena.rescue) + 2 * WALL_T} fill="#94a3b8" />
            <RoomFloor r={arena.rescue} />
          </g>
        )}
        {arena.boards.flatMap((b) =>
          b.tiles.map((t, i) =>
            t.shape === "empty" ? null : (
              <g key={`${b.id}-${i}`} transform={`translate(${(b.col + (i % 3)) * 30} ${(b.row + Math.floor(i / 3)) * 30})`}>
                <rect width="30" height="30" fill="#fff" stroke="#cbd5e1" strokeWidth=".3" />
                <CellArt tile={t} />
              </g>
            ),
          ),
        )}
      </g>
    ),
    [arena, stage, o],
  );

  const pose = frame?.pose ?? stage.start;
  const victims = frame?.victims ?? (stage.hasRoom ? arena.rescue.victims.map((v) => ({ id: v.id, kind: v.kind, x: stage.room.x + v.x * 10, y: stage.room.y + v.y * 10 })) : []);
  return (
    <svg viewBox={`0 0 ${width} ${depth}`} className="size-full bg-slate-200" role="img" aria-label={`${arena.name} vista de cima, com o robô na pista`}>
      <SvgDefs />
      {floor}
      {trail.map((pts, i) => (
        <polyline key={i} points={pts.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(" ")} fill="none" stroke={i === trail.length - 1 ? "#2563eb" : "#94a3b8"} strokeWidth="9" strokeOpacity=".75" />
      ))}
      {victims.map((v) => (
        <circle key={v.id} cx={v.x} cy={v.y} r="22" fill={v.kind === "alive" ? "#e2e8f0" : "#111827"} stroke="#475569" strokeWidth="4" />
      ))}
      {frame?.failures.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y})`} stroke="#dc2626" strokeWidth="14" strokeLinecap="round">
          <path d="M-26 -26L26 26M26 -26L-26 26" />
        </g>
      ))}
      {pose && (
        <g transform={`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`}>
          <RobotTop robot={robot} />
        </g>
      )}
    </svg>
  );
}
