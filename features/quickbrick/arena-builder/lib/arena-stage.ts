/**
 * Arena do Resgate → `StageSpec`, para abrir no mesmo motor 3D dos palcos.
 * Só leitura: a arena continua no formato do Criador de Arenas (cm e ladrilhos).
 *
 * Ladrilhos viram a textura do piso. Obstáculos, passagens, lombadas, paredes
 * da sala, barreiras e vítimas ganham volume. Rampas e gangorras ainda ficam
 * planas: o relevo com inclinação entra junto com o simulador.
 */
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import type { RobotPose } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { StageObject, StageObjectKind, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { TRACK_CELL_MM } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultCameras, defaultLights, defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { cornerTriangle, doorCenter, roomH, roomW, VICTIM_R, wallLength, WALL_T } from "./rescue";
import { HAZARD_SPOTS } from "./tiles";
import type { Project, Rescue, Rot, Tile, Wall } from "./types";

const CM = 10;
/** folga em volta da arena */
const MARGIN = 300; // um ladrilho

export interface ArenaStage {
  spec: StageSpec;
  /** pose no ladrilho de partida, de frente para a linha; `null` sem partida */
  start: RobotPose | null;
  /** canto da sala no palco, mm */
  room: { x: number; y: number };
}

/** ponto do ladrilho (cm, sem giro) depois de girar `rot` quartos no sentido horário */
export function rotateInTile(x: number, y: number, rot: Rot): { x: number; y: number } {
  switch (rot) {
    case 1:
      return { x: 30 - y, y: x };
    case 2:
      return { x: 30 - x, y: 30 - y };
    case 3:
      return { x: y, y: 30 - x };
    default:
      return { x, y };
  }
}

function part(id: string, name: string, kind: StageObjectKind, q: Partial<StageObject>): StageObject {
  return {
    id,
    name,
    kind,
    layerId: "layer-base",
    groupId: null,
    x: 0,
    y: 0,
    z: 0,
    w: 100,
    d: 100,
    h: 100,
    thickness: 20,
    rot: 0,
    scale: 1,
    color: "#94a3b8",
    material: "matte",
    texture: "none",
    visible: true,
    locked: true,
    collision: "box",
    walkable: false,
    movable: false,
    assetId: null,
    notes: "",
    ...q,
  };
}

function hazardParts(t: Tile, key: string, ox: number, oy: number): StageObject[] {
  const out: StageObject[] = [];
  const center = { x: ox + TRACK_CELL_MM / 2, y: oy + TRACK_CELL_MM / 2 };
  const turn = t.rot * 90;
  if (t.hazards.includes("obstacle"))
    out.push(part(`${key}-obstacle`, "Obstáculo", "box", { ...center, w: 100, d: 100, h: SPECS.obstacle.minHeightCm * CM, rot: turn, color: "#b45309", material: "wood", texture: "wood" }));
  if (t.hazards.includes("passage")) {
    const t0 = 20;
    // vão interno igual ao mínimo do manual
    out.push(
      part(`${key}-passage`, "Passagem", "tunnel", {
        ...center,
        w: SPECS.passage.minWidthCm * CM + 2 * t0,
        d: 60,
        h: SPECS.passage.minHeightCm * CM + t0,
        thickness: t0,
        rot: turn,
        color: "#f97316",
        material: "wood",
      }),
    );
  }
  const b = t.hazards.includes("bump") ? HAZARD_SPOTS[t.shape]?.bump : undefined;
  if (b) {
    // mesmas duas faixas do desenho 2D: ±1,6 cm ao longo da linha
    const a = (b.a * Math.PI) / 180;
    for (const along of [-1.6, 1.6]) {
      const off = b.off ?? 0;
      const p = rotateInTile(b.x + along * Math.cos(a) - off * Math.sin(a), b.y + along * Math.sin(a) + off * Math.cos(a), t.rot);
      out.push(
        part(`${key}-bump${along}`, "Lombada", "box", {
          x: ox + p.x * CM,
          y: oy + p.y * CM,
          w: 20,
          d: b.len * CM,
          h: SPECS.bump.maxHeightCm * CM,
          rot: (b.a + turn) % 360,
          color: "#f59e0b",
          walkable: true,
        }),
      );
    }
  }
  return out;
}

/** paredes da sala, cortadas no vão das portas */
function wallParts(r: Rescue, ox: number, oy: number): StageObject[] {
  const W = roomW(r);
  const H = roomH(r);
  const h = SPECS.room.minWallCm * CM;
  const out: StageObject[] = [];
  for (const wall of ["N", "E", "S", "W"] as Wall[]) {
    const horizontal = wall === "N" || wall === "S";
    // paredes de cima e de baixo cobrem os cantos
    const lo = horizontal ? -WALL_T : 0;
    const hi = wallLength(r, wall) + (horizontal ? WALL_T : 0);
    const gaps = [r.entrance, r.exit]
      .filter((d) => d.wall === wall)
      .map((d) => [doorCenter(d) - r.doorWidth / 2, doorCenter(d) + r.doorWidth / 2] as const)
      .sort((a, b) => a[0] - b[0]);
    let from = lo;
    const runs: [number, number][] = [];
    for (const [a, b] of gaps) {
      if (a > from) runs.push([from, a]);
      from = Math.max(from, b);
    }
    if (hi > from) runs.push([from, hi]);
    runs.forEach(([a, b], i) => {
      const mid = (a + b) / 2;
      const c = {
        N: { x: mid, y: -WALL_T / 2 },
        S: { x: mid, y: H + WALL_T / 2 },
        E: { x: W + WALL_T / 2, y: mid },
        W: { x: -WALL_T / 2, y: mid },
      }[wall];
      out.push(
        part(`room-wall-${wall}-${i}`, "Parede da sala", "box", {
          x: ox + c.x * CM,
          y: oy + c.y * CM,
          w: (horizontal ? b - a : WALL_T) * CM,
          d: (horizontal ? WALL_T : b - a) * CM,
          h,
          color: "#f1f5f9",
        }),
      );
    });
  }
  return out;
}

function roomParts(p: Project, ox: number, oy: number): StageObject[] {
  const r = p.rescue;
  const out = wallParts(r, ox, oy);
  const leg = SPECS.room.areaLegCm;
  for (const [corner, color, name] of [
    [r.green, "#16a34a", "Barreira da área verde"],
    [r.red, "#dc2626", "Barreira da área vermelha"],
  ] as const) {
    const t = cornerTriangle(r, corner);
    out.push(
      part(`room-barrier-${corner}`, name, "box", {
        x: ox + ((t.a[0] + t.b[0]) / 2) * CM,
        y: oy + ((t.a[1] + t.b[1]) / 2) * CM,
        w: leg * Math.SQRT2 * CM,
        d: 12,
        h: SPECS.room.barrier[p.level].heightMm,
        rot: (Math.atan2(t.b[1] - t.a[1], t.b[0] - t.a[0]) * 180) / Math.PI,
        color,
      }),
    );
  }
  for (const v of r.victims)
    out.push(
      part(`victim-${v.id}`, v.kind === "alive" ? "Vítima viva" : "Vítima morta", "sphere", {
        x: ox + v.x * CM,
        y: oy + v.y * CM,
        w: 2 * VICTIM_R * CM,
        d: 2 * VICTIM_R * CM,
        h: 2 * VICTIM_R * CM,
        color: v.kind === "alive" ? "#e2e8f0" : "#111827",
        material: v.kind === "alive" ? "metal" : "matte",
        collision: "cylinder",
        movable: true,
      }),
    );
  return out;
}

export function arenaToStage(p: Project): ArenaStage {
  const used = p.boards.filter((b) => b.tiles.some((t) => t.shape !== "empty"));
  const cols = roomW(p.rescue) / 30;
  const rows = roomH(p.rescue) / 30;
  const minCol = Math.min(p.roomPos.col, ...used.map((b) => b.col));
  const minRow = Math.min(p.roomPos.row, ...used.map((b) => b.row));
  const maxCol = Math.max(p.roomPos.col + cols, ...used.map((b) => b.col + 3));
  const maxRow = Math.max(p.roomPos.row + rows, ...used.map((b) => b.row + 3));
  const width = (maxCol - minCol) * TRACK_CELL_MM + 2 * MARGIN;
  const depth = (maxRow - minRow) * TRACK_CELL_MM + 2 * MARGIN;
  const shift = MARGIN / TRACK_CELL_MM;

  const boards = used.map((b) => ({ ...b, col: b.col - minCol + shift, row: b.row - minRow + shift }));
  const objects: StageObject[] = [];
  let start: RobotPose | null = null;
  for (const b of boards)
    b.tiles.forEach((t, i) => {
      if (t.shape === "empty") return;
      const ox = (b.col + (i % 3)) * TRACK_CELL_MM;
      const oy = (b.row + Math.floor(i / 3)) * TRACK_CELL_MM;
      objects.push(...hazardParts(t, `b${b.id}t${i}`, ox, oy));
      // a linha da partida sai para cima (giro 0); 180° no palco é "de costas para a plateia"
      if (t.shape === "start" && !start) start = { x: ox + TRACK_CELL_MM / 2, y: oy + TRACK_CELL_MM / 2, angle: (180 + t.rot * 90) % 360 };
    });
  const room = { x: (p.roomPos.col - minCol) * TRACK_CELL_MM + MARGIN, y: (p.roomPos.row - minRow) * TRACK_CELL_MM + MARGIN };
  objects.push(...roomParts(p, room.x, room.y));

  const base = defaultStageSpec(p.name);
  return {
    spec: {
      ...base,
      id: "arena",
      stage: { width, depth, height: 600 },
      floor: { color: "#ffffff", borderTape: 0, borderColor: "#111827" },
      objects,
      track: { ...p, boards },
      lights: defaultLights(width, depth),
      cameras: defaultCameras(width, depth),
    },
    start,
    room,
  };
}
