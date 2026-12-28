/**
 * Arena do Resgate → `StageSpec`, para abrir no mesmo motor 3D dos palcos.
 * Só leitura: a arena continua no formato do Criador de Arenas (cm e ladrilhos).
 *
 * Ladrilhos no chão viram a textura do piso. Rampas, gangorras e tudo o que o
 * trajeto deixa no alto viram placas (`Deck`) sobre pilares, com o vão livre
 * por baixo. As alturas saem de `elevation.ts`.
 */
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import type { RobotPose } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { StageLight, StageObject, StageObjectKind, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { TRACK_CELL_MM } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultCameras, defaultLights, defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { cornerTriangle, doorCenter, roomH, roomW, VICTIM_R, wallLength, WALL_T } from "./rescue";
import { arenaGraph, DECK_MM, isRamp, mainRoute, placedKey, rampSide, STEP_MM, type ArenaGraph, type Placed, type RouteStep } from "./elevation";
import { checkpointIndexes } from "./checkpoints";
import { flattenPath, linePath, resample, rotateInTile, TILE_PATHS, type Sign } from "./tile-lines";
import { emptyTile, HAZARD_SPOTS, OBSTACLE_SPOTS, terminalSide } from "./tiles";
import type { Door, Project, Rescue, Tile, Wall } from "./types";
import type { Deck } from "@/features/quickbrick/shared/lib/stage3d/engine";

const CM = 10;
/** folga em volta da arena */
const MARGIN = 300; // um ladrilho
/** altura dos tablados sobre o chão do ginásio, mm: quem passa da borda cai */
export const BOARD_MM = 40;

/** objeto de arena com os campos que ela não usa já preenchidos */
export function part(id: string, name: string, kind: StageObjectKind, q: Partial<StageObject>): StageObject {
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
    plain: true,
    ...q,
  };
}

/** as duas faixas da lombada, em cm dentro do ladrilho já girado (±1,6 cm ao longo da linha, como no 2D) */
function bumpStrips(t: Tile) {
  const b = t.hazards.includes("bump") ? HAZARD_SPOTS[t.shape]?.bump : undefined;
  if (!b) return [];
  const a = (b.a * Math.PI) / 180;
  const off = b.off ?? 0;
  return [-1.6, 1.6].map((along) => ({
    ...rotateInTile(b.x + along * Math.cos(a) - off * Math.sin(a), b.y + along * Math.sin(a) + off * Math.cos(a), t.rot),
    len: b.len,
    rot: (b.a + t.rot * 90) % 360,
  }));
}

/**
 * O que está impresso no ladrilho em 3D: linha, falhas, fitas e marcações
 * verdes. Rampa, gangorra, lombada, obstáculo e passagem já aparecem como peças,
 * sem as setas e faixas que os identificam no mapa 2D.
 */
const printed = (t: Tile): Tile => ({ ...t, over: undefined, hazards: t.hazards.filter((h) => h === "gap") });

/** as lombadas e as paredes são brancas (p. 29 e 38) */
const WHITE = "#efece4";

function hazardParts(t: Tile, key: string, ox: number, oy: number, z: number): StageObject[] {
  const out: StageObject[] = [];
  const center = { x: ox + TRACK_CELL_MM / 2, y: oy + TRACK_CELL_MM / 2, z };
  const turn = t.rot * 90;
  if (t.hazards.includes("obstacle")) {
    // o manual cita tijolo, pedra, garrafa e caixa cheia (p. 28): aqui, tijolos ou bloco, conforme o lugar
    const prop = (Math.round(ox / TRACK_CELL_MM) + 2 * Math.round(oy / TRACK_CELL_MM)) % 3 === 2 ? "concrete" : "bricks";
    const spot = OBSTACLE_SPOTS[t.shape] ?? { x: 15, y: 15 };
    const on = rotateInTile(spot.x, spot.y, t.rot);
    // na curva fica de quina para a linha
    const skew = t.shape === "curve" ? 45 : 0;
    out.push(part(`${key}-obstacle`, "Obstáculo", "box", { x: ox + on.x * CM, y: oy + on.y * CM, z, prop, w: 100, d: 100, h: SPECS.obstacle.minHeightCm * CM, rot: turn + skew, color: "#a9573a" }));
  }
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
        prop: "passage",
        color: "#e06a1c",
      }),
    );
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
          z: -BOARD_MM,
          h: h + BOARD_MM,
          prop: "room-wall",
          color: WHITE,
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
  for (const [corner, prop, name] of [
    [r.green, "area-green", "Barreira da área verde"],
    [r.red, "area-red", "Barreira da área vermelha"],
  ] as const) {
    const t = cornerTriangle(r, corner);
    out.push(
      part(`room-barrier-${corner}`, name, "box", {
        x: ox + ((t.a[0] + t.b[0]) / 2) * CM,
        y: oy + ((t.a[1] + t.b[1]) / 2) * CM,
        w: leg * Math.SQRT2 * CM,
        d: 12,
        h: SPECS.room.barrier[p.level].heightMm,
        // o desenho espera o canto da sala atrás da barreira
        rot: ((Math.atan2(t.corner[0] - (t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2 - t.corner[1]) * 180) / Math.PI + 360) % 360,
        prop,
        color: prop === "area-green" ? "#2b8a4b" : "#b9322b",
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
        prop: v.kind === "alive" ? "victim-alive" : "victim-dead",
        color: v.kind === "alive" ? "#d5d8db" : "#1c1c1b",
        material: v.kind === "alive" ? "metal" : "matte",
        collision: "cylinder",
        movable: true,
      }),
    );
  return out;
}

/* ------------------------------------------------------------------ */
/*                        placas (rampas e andares)                   */
/* ------------------------------------------------------------------ */

const PILLAR = 25;
/** quanto a ponta alta da gangorra sobe: 30 cm a 20° */
export const SEESAW_RISE_MM = Math.round(TRACK_CELL_MM * Math.sin((SPECS.seesaw.angleDeg * Math.PI) / 180));
/** cantos de cada lado: 0 = N, 1 = L, 2 = S, 3 = O; cantos em sentido horário desde o noroeste */
const SIDE_CORNERS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
];

/** luz de ginásio: principal alta e lateral, para as rampas e os obstáculos terem volume */
export function arenaLights(w: number, d: number): StageLight[] {
  const [ambient, key] = defaultLights(w, d);
  const target = { x: w / 2, y: d / 2, z: 0 };
  return [
    { ...ambient, intensity: 0.62 },
    { ...key, position: { x: w * 0.1 - 1100, y: d + 900, z: 2600 }, target, color: "#fff1dc", intensity: 2.5 },
    { ...key, id: "light-rim", name: "Contraluz", position: { x: w + 1200, y: -1600, z: 1800 }, target, color: "#e8eef4", intensity: 0.5, castShadow: false },
  ];
}

type Tops = [number, number, number, number];
const tilted = (z: number, highSide: number, rise: number): Tops => [0, 1, 2, 3].map((c) => z + (SIDE_CORNERS[highSide].includes(c) ? rise : 0)) as Tops;

/** folha com os desenhos das placas: ladrilhos em grade e a sala no fim */
const ATLAS_COLS = 6;
export interface DeckArt {
  tile: Tile | "room" | "blank";
  x: number;
  y: number;
}

export interface ArenaStage {
  spec: StageSpec;
  /** pose no ladrilho de partida, de frente para a linha; `null` sem partida */
  start: (RobotPose & { z: number }) | null;
  /** canto da sala no palco e altura do piso dela, mm */
  room: { x: number; y: number; z: number };
  /** falso na arena de treino, que liga a partida direto à chegada */
  hasRoom: boolean;
  /** tablados e sala que estão no chão, mm: fora deles não há piso */
  platforms: { x: number; y: number; w: number; d: number }[];
  /** sala de resgate fora do chão: não é tablado, mas entra no enquadramento */
  raised: { x: number; y: number; w: number; d: number }[];
  /** posição do canto do palco no espaço de trabalho, em ladrilhos */
  origin: { col: number; row: number };
  decks: Deck[];
  atlas: { width: number; height: number; art: DeckArt[] };
  ride: Ride | null;
}

export const deckId = (a: Placed) => `deck-${placedKey(a)}`;

/**
 * `flipped`: gangorras já tombadas para o outro lado (o robô passou do meio).
 */
export function arenaToStage(p: Project, flipped: ReadonlySet<string> = new Set()): ArenaStage {
  const used = p.boards.filter((b) => b.tiles.some((t) => t.shape !== "empty"));
  const cols = roomW(p.rescue) / 30;
  const rows = roomH(p.rescue) / 30;
  const g = arenaGraph(p);
  const route = mainRoute(g);
  // arena de treino, sem fita prata nem preta: a sala não entra na cena
  const hasRoom = !route.direct;
  const cells = [...used.map((b) => ({ c0: b.col, r0: b.row, c1: b.col + 3, r1: b.row + 3 })), ...(hasRoom ? [{ c0: p.roomPos.col, r0: p.roomPos.row, c1: p.roomPos.col + cols, r1: p.roomPos.row + rows }] : [])];
  const minCol = Math.min(...cells.map((c) => c.c0));
  const minRow = Math.min(...cells.map((c) => c.r0));
  const maxCol = Math.max(...cells.map((c) => c.c1));
  const maxRow = Math.max(...cells.map((c) => c.r1));
  const width = (maxCol - minCol) * TRACK_CELL_MM + 2 * MARGIN;
  const depth = (maxRow - minRow) * TRACK_CELL_MM + 2 * MARGIN;
  const shift = MARGIN / TRACK_CELL_MM;

  const at = (a: Placed) => ({ x: (a.x - minCol) * TRACK_CELL_MM + MARGIN, y: (a.y - minRow) * TRACK_CELL_MM + MARGIN });
  const roomZ = g.room * STEP_MM;
  const room = { x: (p.roomPos.col - minCol) * TRACK_CELL_MM + MARGIN, y: (p.roomPos.row - minRow) * TRACK_CELL_MM + MARGIN, z: roomZ };
  /** lado por onde o trajeto chega em cada ladrilho */
  const arrives = new Map([...(route.before ?? []), ...(route.after ?? []), ...(route.direct ?? [])].map((s) => [placedKey(s.at), s.from] as const));

  const objects: StageObject[] = [];
  const decks: Deck[] = [];
  const art: DeckArt[] = [];
  const raised = new Set<string>();
  const cell = (i: number) => ({ x: (i % ATLAS_COLS) * TRACK_CELL_MM, y: Math.floor(i / ATLAS_COLS) * TRACK_CELL_MM });

  const pillars = (id: string, x: number, y: number, w: number, d: number, top: Tops) =>
    (
      [
        [PILLAR / 2, PILLAR / 2],
        [w - PILLAR / 2, PILLAR / 2],
        [w - PILLAR / 2, d - PILLAR / 2],
        [PILLAR / 2, d - PILLAR / 2],
      ] as const
    ).forEach(([px, py], c) => {
      const h = top[c] - DECK_MM;
      if (h > 5) objects.push(part(`${id}-pillar-${c}`, "Pilar", "box", { x: x + px, y: y + py, w: PILLAR, d: PILLAR, h, prop: "pillar", color: "#dcbc8a" }));
    });
  const addDeck = (id: string, x: number, y: number, top: Tops, tile: DeckArt["tile"], extra: Partial<Deck> = {}) => {
    const c = cell(art.length);
    art.push({ tile, ...c });
    // o recorte vira fração da folha no fim, quando a altura dela é conhecida
    decks.push({ id, x, y, w: TRACK_CELL_MM, d: TRACK_CELL_MM, top, thickness: DECK_MM, uv: { ...c, w: TRACK_CELL_MM, h: TRACK_CELL_MM }, ...extra });
  };

  let start: ArenaStage["start"] = null;
  for (const a of g.all) {
    const { tile: t } = a;
    const { x, y } = at(a);
    const z = g.base.get(placedKey(a))! * STEP_MM;
    const id = deckId(a);
    const seesaw = t.hazards.includes("seesaw");
    if (z > 0 || isRamp(t) || seesaw) {
      raised.add(placedKey(a));
      if (seesaw) {
        // parada, a gangorra encosta no chão do lado de quem chega
        const from = arrives.get(placedKey(a)) ?? (t.rot + 2) % 4;
        const high = flipped.has(id) ? from : (from + 2) % 4;
        if (z > 0) {
          const flat: Tops = [z, z, z, z];
          addDeck(`${id}-base`, x, y, flat, "blank");
          pillars(id, x, y, TRACK_CELL_MM, TRACK_CELL_MM, flat);
        }
        objects.push(part(`${id}-pivot`, "Eixo da gangorra", "box", { x: x + 150, y: y + 150, z, w: 280, d: 16, h: SEESAW_RISE_MM / 2 - DECK_MM, rot: from % 2 ? 90 : 0, prop: "pillar", color: "#dcbc8a" }));
        addDeck(id, x, y, tilted(z, high, SEESAW_RISE_MM), printed(t));
      } else {
        const top = isRamp(t) ? tilted(z, rampSide(t), STEP_MM) : ([z, z, z, z] as Tops);
        addDeck(id, x, y, top, printed(t), {
          bumps: bumpStrips(t).map((b) => ({ x: b.x * CM, y: b.y * CM, rot: b.rot, w: 20, d: b.len * CM, h: SPECS.bump.maxHeightCm * CM, color: WHITE })),
        });
        pillars(id, x, y, TRACK_CELL_MM, TRACK_CELL_MM, top);
      }
    } else {
      bumpStrips(t).forEach((b, i) =>
        objects.push(
          part(`${id}-bump${i}`, "Lombada", "box", { x: x + b.x * CM, y: y + b.y * CM, w: 20, d: b.len * CM, h: SPECS.bump.maxHeightCm * CM, rot: b.rot, prop: "bump", color: WHITE, walkable: true }),
        ),
      );
    }
    objects.push(...hazardParts(t, id, x, y, z));
    // a linha da partida sai para cima (giro 0); 180° no palco é "de costas para a plateia"
    if (t.shape === "start" && !start) start = { x: x + 150, y: y + 150, z, angle: (180 + t.rot * 90) % 360 };
  }

  const rw = roomW(p.rescue) * CM;
  const rd = roomH(p.rescue) * CM;
  if (hasRoom) objects.push(...roomParts(p, room.x, room.y).map((o) => ({ ...o, z: o.z + roomZ })));
  const roomRow = Math.ceil(art.length / ATLAS_COLS) * TRACK_CELL_MM;
  let height = roomRow;
  if (hasRoom && roomZ > 0) {
    const top: Tops = [roomZ, roomZ, roomZ, roomZ];
    art.push({ tile: "room", x: 0, y: roomRow });
    decks.push({ id: "deck-room", x: room.x, y: room.y, w: rw, d: rd, top, thickness: DECK_MM, uv: { x: 0, y: roomRow, w: rw, h: rd } });
    pillars("deck-room", room.x, room.y, rw, rd, top);
    height += rd;
  }
  const ride = buildRide(p, g, route, at, room);
  if (ride)
    for (const i of checkpointIndexes(p, ride)) {
      const m = markerSpot(ride.tiles[i]);
      objects.push(part(`checkpoint-${i}`, "Checkpoint", "cylinder", { ...m, w: MARKER_MM, d: MARKER_MM, h: 5, prop: "marker", color: "#ec7420", collision: "none" }));
    }
  const sheet = { width: ATLAS_COLS * TRACK_CELL_MM, height: Math.max(TRACK_CELL_MM, height) };
  for (const k of decks) k.uv = { x: k.uv.x / sheet.width, y: k.uv.y / sheet.height, w: k.uv.w / sheet.width, h: k.uv.h / sheet.height };

  const boards = used.map((b) => ({
    ...b,
    col: b.col - minCol + shift,
    row: b.row - minRow + shift,
    // só o que está no chão entra na textura do piso
    tiles: b.tiles.map((t, i): Tile => (t.shape === "empty" || raised.has(`${b.col + (i % 3)},${b.row + Math.floor(i / 3)},0`) ? emptyTile() : printed(t))),
  }));

  const base = defaultStageSpec(p.name);
  return {
    spec: {
      ...base,
      id: "arena",
      stage: { width, depth, height: 600 },
      floor: { color: "#ffffff", borderTape: 0, borderColor: "#111827" },
      objects,
      track: { ...p, boards },
      lights: arenaLights(width, depth),
      cameras: defaultCameras(width, depth),
    },
    start,
    room,
    hasRoom,
    platforms: [
      ...used.map((b) => ({ x: (b.col - minCol) * TRACK_CELL_MM + MARGIN, y: (b.row - minRow) * TRACK_CELL_MM + MARGIN, w: 3 * TRACK_CELL_MM, d: 3 * TRACK_CELL_MM })),
      ...(hasRoom && roomZ === 0 ? [{ x: room.x, y: room.y, w: rw, d: rd }] : []),
    ],
    raised: hasRoom && roomZ > 0 ? [{ x: room.x, y: room.y, w: rw, d: rd }] : [],
    origin: { col: minCol - shift, row: minRow - shift },
    decks,
    atlas: { ...sheet, art },
    ride,
  };
}

/** marcador laranja de checkpoint (30 mm, p. 46), aumentado para dar para ver de longe */
const MARKER_MM = 40;

/** canto do ladrilho mais longe da linha, em mm na arena */
export function markerSpot(t: RideTile): { x: number; y: number; z: number } {
  const side = TRACK_CELL_MM / CM;
  const lines = flattenPath(TILE_PATHS[t.at.tile.shape] ?? "").map((l) => l.map(([x, y]) => rotateInTile(x, y, t.at.tile.rot)));
  const away = (p: { x: number; y: number }) => Math.min(...lines.flat().map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
  const inset = 5;
  const best = [
    { x: inset, y: inset },
    { x: side - inset, y: inset },
    { x: side - inset, y: side - inset },
    { x: inset, y: side - inset },
  ].reduce((a, b) => (away(b) > away(a) + 0.01 ? b : a));
  return { x: t.x + best.x * CM, y: t.y + best.y * CM, z: t.z };
}

/* ------------------------------------------------------------------ */
/*                         passeio pelo trajeto                       */
/* ------------------------------------------------------------------ */

export interface RidePoint {
  x: number;
  y: number;
  z: number;
  /** distância desde a partida, mm */
  s: number;
}

export interface RideTile {
  at: Placed;
  /** canto do ladrilho na arena e altura do lado mais baixo, mm */
  x: number;
  y: number;
  z: number;
  /** o que as marcações verdes mandam fazer */
  sign: Sign | null;
  /** começo, meio e fim no trajeto, mm desde a partida */
  s0: number;
  mid: number;
  s1: number;
  /** trecho em `Ride.points` */
  p0: number;
  p1: number;
}

/** caminho completo, da partida à chegada, na altura certa em cada ponto */
export interface Ride {
  points: RidePoint[];
  length: number;
  /** ladrilhos na ordem do trajeto; um cruzamento aparece a cada passagem */
  tiles: RideTile[];
  /** travessia da sala de resgate; `null` na arena de treino sem sala */
  room: { s0: number; s1: number } | null;
  /** onde cada gangorra tomba */
  seesaws: { id: string; s: number }[];
}

function buildRide(p: Project, g: ArenaGraph, route: ReturnType<typeof mainRoute>, at: (a: Placed) => { x: number; y: number }, room: { x: number; y: number; z: number }): Ride | null {
  if (!route.direct && (!route.before || !route.after)) return null;
  const tiles: Ride["tiles"] = [];
  const points: RidePoint[] = [];
  const seesaws: Ride["seesaws"] = [];
  const add = (x: number, y: number, z: number) => {
    const last = points[points.length - 1];
    const d = last ? Math.hypot(x - last.x, y - last.y, z - last.z) : 0;
    if (last && d < 0.5) return;
    points.push({ x, y, z, s: last ? last.s + d : 0 });
  };

  const tile = (step: RouteStep) => {
    const { at: a, sign = null } = step;
    const t = a.tile;
    const o = at(a);
    const base = g.base.get(placedKey(a))! * STEP_MM;
    const door = terminalSide(t) >= 0 ? terminalSide(t) : null;
    const from = step.from ?? door;
    const path = resample(linePath(t, from, step.to ?? door, sign), 2.5);
    const seesaw = t.hazards.includes("seesaw");
    const z = (u: number) => {
      if (isRamp(t)) return base + STEP_MM * (from === rampSide(t) ? 1 - u : u);
      if (seesaw) return base + SEESAW_RISE_MM * (u < 0.5 ? u : 1 - u);
      return base;
    };
    const lengths = path.map((p, i) => (i ? Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y) : 0));
    const whole = lengths.reduce((n, d) => n + d, 0) || 1;
    const p0 = points.length;
    const s0 = points[p0 - 1]?.s ?? 0;
    let done = 0;
    path.forEach((p, i) => {
      done += lengths[i];
      add(o.x + p.x * CM, o.y + p.y * CM, z(done / whole));
    });
    const s1 = points[points.length - 1].s;
    if (seesaw) seesaws.push({ id: deckId(a), s: (s0 + s1) / 2 });
    // no começo e no fim o robô só anda metade do ladrilho
    const mid = from === null ? s0 : step.to === null && door === null ? s1 : (s0 + s1) / 2;
    tiles.push({ at: a, x: o.x, y: o.y, z: base, sign, s0, mid, s1, p0: Math.max(0, p0 - 1), p1: points.length - 1 });
  };

  const end = () => points[points.length - 1].s;
  if (route.direct) {
    route.direct.forEach(tile);
    return { points, length: end(), seesaws, tiles, room: null };
  }

  const inside = (d: Door, depth: number) => {
    const W = roomW(p.rescue);
    const H = roomH(p.rescue);
    const c = doorCenter(d);
    const q = { N: { x: c, y: depth }, S: { x: c, y: H - depth }, E: { x: W - depth, y: c }, W: { x: depth, y: c } }[d.wall];
    return [room.x + q.x * CM, room.y + q.y * CM, room.z] as const;
  };

  route.before!.forEach(tile);
  const r0 = end();
  add(...inside(p.rescue.entrance, 20));
  add(...inside(p.rescue.exit, 20));
  add(...inside(p.rescue.exit, 0));
  const r1 = end();
  route.after!.forEach(tile);
  return { points, length: end(), seesaws, tiles, room: { s0: r0, s1: r1 } };
}

/** placa da gangorra a meio caminho: 1 = parada como na partida, −1 = tombada */
export function tiltDeck(k: Deck, tilt: number): Deck {
  const mid = (Math.min(...k.top) + Math.max(...k.top)) / 2;
  return { ...k, top: k.top.map((h) => mid + (h - mid) * tilt) as Tops };
}

export function pointAt(r: Ride, s: number): { x: number; y: number; z: number } {
  const d = Math.max(0, Math.min(r.length, s));
  let lo = 0;
  let hi = r.points.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (r.points[m].s <= d) lo = m;
    else hi = m;
  }
  const a = r.points[lo];
  const b = r.points[hi];
  const u = b.s > a.s ? (d - a.s) / (b.s - a.s) : 0;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
}

/** pose do robô a `s` mm da partida; `reach` é a meia distância entre os apoios */
export function ridePose(r: Ride, s: number, reach = 50): RobotPose & { z: number; pitch: number } {
  const p = pointAt(r, s);
  const a = pointAt(r, s - reach);
  const b = pointAt(r, s + reach);
  const flat = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    x: p.x,
    y: p.y,
    // apoiado nos dois eixos, sem afundar na quina da rampa
    z: Math.max(p.z, (a.z + b.z) / 2),
    angle: ((Math.atan2(-(b.x - a.x), b.y - a.y) * 180) / Math.PI + 360) % 360,
    pitch: flat > 1 ? (Math.atan2(b.z - a.z, flat) * 180) / Math.PI : 0,
  };
}
