"use client";

import { useMemo } from "react";
import { BOARD_MM, type ArenaStage } from "../lib/arena-stage";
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
      <path d={tri(r.green)} fill="#2b8a4b" />
      <path d={tri(r.red)} fill="#b9322b" />
      {[
        { ...doorStrip(r, r.entrance), fill: "#b9bdc1" },
        { ...doorStrip(r, r.exit), fill: "#1c1c1b" },
      ].map(({ x, y, w, h, fill }, i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </g>
  );
}

/** marcação a lápis dos ladrilhos de 30 cm */
const SEAM = "#c9c4b8";

/** desenhos que o 3D recorta: placas elevadas e o piso da sala */
export function useArenaScene(project: Project, stage: ArenaStage) {
  const { room, hasRoom, decks, atlas, platforms, raised } = stage;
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
              <rect x=".1" y=".1" width="29.8" height="29.8" fill="#ffffff" stroke={SEAM} strokeWidth=".2" />
              {a.tile !== "blank" && <TileArt tile={a.tile} labels={false} />}
            </>
          )}
        </g>
      )),
    }),
    [decks, atlas, project.rescue],
  );
  const floorArt = useMemo(
    () => ({
      key: JSON.stringify([project.rescue, room, platforms]),
      node: (
        <>
          <path
            d={platforms.map((p) => [1, 2].map((i) => `M${p.x + (i * p.w) / 3} ${p.y}v${p.d}M${p.x} ${p.y + (i * p.d) / 3}h${p.w}`).join("")).join("")}
            stroke={SEAM}
            strokeWidth="1.6"
            style={{ mixBlendMode: "multiply" }}
          />
          {hasRoom && room.z === 0 && (
            <g transform={`translate(${room.x} ${room.y}) scale(10)`}>
              <RoomFloor r={project.rescue} />
            </g>
          )}
        </>
      ),
    }),
    [project.rescue, room, hasRoom, platforms],
  );
  const floorplan = useMemo(() => ({ platforms, raised, height: BOARD_MM }), [platforms, raised]);
  return { decks: deckSheet, floorArt, floorplan };
}
