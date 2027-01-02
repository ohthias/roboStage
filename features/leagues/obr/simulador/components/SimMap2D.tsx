"use client";

import { useMemo } from "react";
import { RoomFloor } from "@/features/quickbrick/arena-builder/components/ArenaScene";
import { CellArt, SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { arenaToStage, markerSpot } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { canBeCheckpoint, checkpointIndexes, tileKey } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import { roomH, roomW, WALL_T } from "@/features/quickbrick/arena-builder/lib/rescue";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { RobotTop } from "@/features/quickbrick/shared/components/stage/RobotArt";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { useSim, type SimStore } from "../hooks/useSimulation";

const MARK = { open: "#f97316", reached: "#16a34a", skipped: "#94a3b8" } as const;

/** Arena vista de cima, em mm: leve o bastante para celular e sem WebGL. */
export default function SimMap2D({ arena, robot, store, onPick }: { arena: Project; robot: RobotSpec; store: SimStore; /** escolhendo checkpoints: ladrilho clicado */ onPick?: (key: string) => void }) {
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

  const marks = useMemo(() => {
    const { ride } = stage;
    if (!ride) return [];
    return checkpointIndexes(arena, ride).map((index) => ({ index, ...markerSpot(ride.tiles[index]) }));
  }, [arena, stage]);
  const state = new Map(frame?.checkpoints.map((c) => [c.index, c.status]));
  // cada ladrilho uma vez, mesmo que o trajeto passe duas vezes por ele
  const choices = useMemo(() => {
    if (!onPick || !stage.ride) return [];
    const seen = new Set<string>();
    return stage.ride.tiles.filter((t) => canBeCheckpoint(t.at.tile) && !seen.has(tileKey(t.at)) && seen.add(tileKey(t.at)));
  }, [onPick, stage]);

  const pose = frame?.pose ?? stage.start;
  const victims = frame?.victims ?? (stage.hasRoom ? arena.rescue.victims.map((v) => ({ id: v.id, kind: v.kind, x: stage.room.x + v.x * 10, y: stage.room.y + v.y * 10 })) : []);
  return (
    <svg viewBox={`0 0 ${width} ${depth}`} className="size-full bg-slate-300" role={onPick ? "group" : "img"} aria-label={onPick ? "Escolha os ladrilhos de checkpoint" : `${arena.name} vista de cima, com o robô na pista`}>
      <SvgDefs />
      {floor}
      {marks.map((m, i) => (
        <g key={m.index} transform={`translate(${m.x} ${m.y})`}>
          <circle r="26" fill={MARK[state.get(m.index) ?? "open"]} stroke="#fff" strokeWidth="5" />
          <text textAnchor="middle" y="10" fontSize="30" fontWeight="800" fill="#fff">
            {i + 1}
          </text>
        </g>
      ))}
      {choices.map((t) => {
        const key = tileKey(t.at);
        const on = !!t.at.tile.checkpoint;
        return (
          <rect
            key={key}
            x={t.x + 8}
            y={t.y + 8}
            width="284"
            height="284"
            rx="16"
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`Tablado ${t.at.boardId}, linha ${Math.floor(t.at.idx / 3) + 1}, coluna ${(t.at.idx % 3) + 1}${t.at.layer ? ", em cima" : ""}`}
            className="cursor-pointer outline-none focus-visible:stroke-blue-600"
            fill="#f97316"
            fillOpacity={on ? 0.28 : 0.07}
            stroke="#f97316"
            strokeWidth={on ? 10 : 5}
            strokeDasharray={on ? undefined : "18 14"}
            onClick={() => onPick!(key)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              onPick!(key);
            }}
          />
        );
      })}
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
        <g transform={`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`} opacity={onPick ? 0.35 : 1} pointerEvents="none">
          <RobotTop robot={robot} />
        </g>
      )}
    </svg>
  );
}
