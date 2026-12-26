"use client";

import { useMemo } from "react";
import type { ArenaStage } from "../lib/arena-stage";
import { cornerTriangle, doorStrip, roomH, roomW } from "../lib/rescue";
import type { Project, Rescue } from "../lib/types";
import { TileArt } from "./TileSvg";

export function RoomFloor({ r }: { r: Rescue }) {
  const tri = (c: Rescue["green"]) => {
    const t = cornerTriangle(r, c);
    return `M${t.corner}L${t.a}L${t.b}Z`;
  };
  return (
    <g>
      <rect width={roomW(r)} height={roomH(r)} fill="#ffffff" />
      <path d={tri(r.green)} fill="#22c55e" />
      <path d={tri(r.red)} fill="#ef4444" />
      {[
        { ...doorStrip(r, r.entrance), fill: "#94a3b8" },
        { ...doorStrip(r, r.exit), fill: "#0f172a" },
      ].map(({ x, y, w, h, fill }, i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </g>
  );
}

/** desenhos que o 3D recorta: placas elevadas e o piso da sala */
export function useArenaScene(project: Project, stage: ArenaStage) {
  const { room, hasRoom, decks, atlas } = stage;
  const deckSheet = useMemo(
    () => ({
      list: decks,
      key: JSON.stringify([atlas.art, project.rescue]),
      width: atlas.width,
      height: atlas.height,
      art: atlas.art.map((a, i) => (
        <g key={i} transform={`translate(${a.x} ${a.y}) scale(10)`}>
          {a.tile === "room" ? (
            <RoomFloor r={project.rescue} />
          ) : (
            <>
              <rect width="30" height="30" fill="#ffffff" />
              {a.tile !== "blank" && <TileArt tile={a.tile} />}
            </>
          )}
        </g>
      )),
    }),
    [decks, atlas, project.rescue],
  );
  const floorArt = useMemo(
    () => ({
      key: JSON.stringify([project.rescue, room]),
      node:
        !hasRoom || room.z > 0 ? null : (
          <g transform={`translate(${room.x} ${room.y}) scale(10)`}>
            <RoomFloor r={project.rescue} />
          </g>
        ),
    }),
    [project.rescue, room, hasRoom],
  );
  return { decks: deckSheet, floorArt };
}
