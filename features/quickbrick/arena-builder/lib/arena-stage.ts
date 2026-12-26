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
import type { StageObject, StageObjectKind, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { TRACK_CELL_MM } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultCameras, defaultLights, defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { cornerTriangle, doorCenter, roomH, roomW, VICTIM_R, wallLength, WALL_T } from "./rescue";
import { arenaGraph, DECK_MM, isRamp, mainRoute, placedKey, rampSide, STEP_MM, type ArenaGraph, type Placed, type RouteStep } from "./elevation";
import { emptyTile, HAZARD_SPOTS, terminalSide } from "./tiles";
import type { Door, Project, Rescue, Rot, Tile, Wall } from "./types";
import type { Deck } from "@/features/quickbrick/shared/lib/stage3d/engine";

const CM = 10;
/** folga em volta da arena */
const MARGIN = 300; // um ladrilho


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
const BUMP_COLOR = "#f59e0b";

function hazardParts(t: Tile, key: string, ox: number, oy: number, z: number): StageObject[] {
  const out: StageObject[] = [];
  const center = { x: ox + TRACK_CELL_MM / 2, y: oy + TRACK_CELL_MM / 2, z };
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
      if (h > 5) objects.push(part(`${id}-pillar-${c}`, "Pilar", "box", { x: x + px, y: y + py, w: PILLAR, d: PILLAR, h, color: "#a16207", material: "wood" }));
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
        objects.push(part(`${id}-pivot`, "Eixo da gangorra", "box", { x: x + 150, y: y + 150, z, w: 280, d: 16, h: SEESAW_RISE_MM / 2 - DECK_MM, rot: from % 2 ? 90 : 0, color: "#0369a1" }));
        addDeck(id, x, y, tilted(z, high, SEESAW_RISE_MM), t);
      } else {
        const top = isRamp(t) ? tilted(z, rampSide(t), STEP_MM) : ([z, z, z, z] as Tops);
        addDeck(id, x, y, top, t, {
          bumps: bumpStrips(t).map((b) => ({ x: b.x * CM, y: b.y * CM, rot: b.rot, w: 20, d: b.len * CM, h: SPECS.bump.maxHeightCm * CM, color: BUMP_COLOR })),
        });
        pillars(id, x, y, TRACK_CELL_MM, TRACK_CELL_MM, top);
      }
    } else {
      bumpStrips(t).forEach((b, i) =>
        objects.push(
          part(`${id}-bump${i}`, "Lombada", "box", { x: x + b.x * CM, y: y + b.y * CM, w: 20, d: b.len * CM, h: SPECS.bump.maxHeightCm * CM, rot: b.rot, color: BUMP_COLOR, walkable: true }),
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
  const sheet = { width: ATLAS_COLS * TRACK_CELL_MM, height: Math.max(TRACK_CELL_MM, height) };
  for (const k of decks) k.uv = { x: k.uv.x / sheet.width, y: k.uv.y / sheet.height, w: k.uv.w / sheet.width, h: k.uv.h / sheet.height };

  const boards = used.map((b) => ({
    ...b,
    col: b.col - minCol + shift,
    row: b.row - minRow + shift,
    // só o que está no chão entra na textura do piso
    tiles: b.tiles.map((t, i): Tile => (t.shape === "empty" || raised.has(`${b.col + (i % 3)},${b.row + Math.floor(i / 3)},0`) ? emptyTile() : { ...t, over: undefined })),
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
      lights: defaultLights(width, depth),
      cameras: defaultCameras(width, depth),
    },
    start,
    room,
    hasRoom,
    origin: { col: minCol - shift, row: minRow - shift },
    decks,
    atlas: { ...sheet, art },
    ride: buildRide(p, g, route, at, room),
  };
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

/** caminho completo, da partida à chegada, na altura certa em cada ponto */
export interface Ride {
  points: RidePoint[];
  length: number;
  /** trecho de cada ladrilho, na ordem do trajeto; `mid` é o centro */
  tiles: { at: Placed; s0: number; mid: number; s1: number }[];
  /** travessia da sala de resgate; `null` na arena de treino sem sala */
  room: { s0: number; s1: number } | null;
  /** onde cada gangorra tomba */
  seesaws: { id: string; s: number }[];
}

const HALF = TRACK_CELL_MM / 2;
const SIDE_XY = [
  { x: 0, y: -HALF },
  { x: HALF, y: 0 },
  { x: 0, y: HALF },
  { x: -HALF, y: 0 },
];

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
    const { at: a } = step;
    const t = a.tile;
    const o = at(a);
    const c = { x: o.x + HALF, y: o.y + HALF };
    const base = g.base.get(placedKey(a))! * STEP_MM;
    const from = step.from ?? (terminalSide(t) >= 0 ? terminalSide(t) : null);
    const to = step.to ?? (terminalSide(t) >= 0 ? terminalSide(t) : null);
    const p0 = from === null ? { x: 0, y: 0 } : SIDE_XY[from];
    const p1 = to === null ? { x: 0, y: 0 } : SIDE_XY[to];
    const seesaw = t.hazards.includes("seesaw");
    const z = (u: number) => {
      if (isRamp(t)) return base + STEP_MM * (from === rampSide(t) ? 1 - u : u);
      if (seesaw) return base + SEESAW_RISE_MM * (u < 0.5 ? u : 1 - u);
      return base;
    };
    const turn = from !== null && to !== null && (from + to) % 2 === 1;
    // curva: quarto de volta em torno do canto entre os dois lados
    const k = { x: p0.x + p1.x, y: p0.y + p1.y };
    const n = 8;
    const s0 = points[points.length - 1]?.s ?? 0;
    let mid = s0;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const w = (u * Math.PI) / 2;
      const q = turn
        ? { x: k.x + (p0.x - k.x) * Math.cos(w) + (p1.x - k.x) * Math.sin(w), y: k.y + (p0.y - k.y) * Math.cos(w) + (p1.y - k.y) * Math.sin(w) }
        : { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u };
      add(c.x + q.x, c.y + q.y, z(u));
      if (i === n / 2) mid = points[points.length - 1].s;
      if (seesaw && i === n / 2) seesaws.push({ id: deckId(a), s: points[points.length - 1].s });
    }
    // no começo e no fim o robô só anda metade do ladrilho
    tiles.push({ at: a, s0, mid: step.from === null && terminalSide(t) < 0 ? s0 : step.to === null && terminalSide(t) < 0 ? points[points.length - 1].s : mid, s1: points[points.length - 1].s });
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

function pointAt(r: Ride, s: number): { x: number; y: number; z: number } {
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
