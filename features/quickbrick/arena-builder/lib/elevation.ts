/**
 * Andares da arena. Ninguém informa alturas: elas saem do trajeto. A linha
 * começa no chão, cada ladrilho de rampa sobe (ou desce) um degrau, e tudo o
 * que vem depois continua naquela altura, inclusive a sala de resgate.
 *
 * Medidas do Manual de Regras da OBR 2026 (Resgate):
 * - rampa de no máximo 25° (p. 31);
 * - ladrilho sobre ladrilho com 25 cm livres por baixo, em pilares de 25 mm nos
 *   cantos (p. 23). Dois ladrilhos de rampa bastam: 2 × 13,5 cm = 27 cm, a 24,2°,
 *   menos 1,5 cm do ladrilho, deixam 25,5 cm livres;
 * - descida logo depois de subida (ou o contrário) é proibida (p. 31).
 */
import { connections, DIRS, sideGroups, terminalSide, type Layer } from "./tiles";
import type { Project, Tile } from "./types";

/** altura que um ladrilho de rampa vence, mm */
export const STEP_MM = 135;
/** espessura do ladrilho elevado, mm */
export const DECK_MM = 15;
/** degraus de diferença para passar por baixo */
export const UNDERPASS_STEPS = 2;
export const RAMP_DEG = (Math.atan(STEP_MM / 300) * 180) / Math.PI;

export interface Placed {
  tile: Tile;
  layer: Layer;
  boardId: number;
  idx: number;
  x: number;
  y: number;
}

export const placedKey = (a: Placed) => `${a.x},${a.y},${a.layer}`;
export const isRamp = (t: Tile) => t.hazards.includes("ramp");
/** lado alto da rampa: a seta do ladrilho aponta para ele */
export const rampSide = (t: Tile): number => t.rot;

export interface ArenaGraph {
  all: Placed[];
  /** altura do lado mais baixo de cada ladrilho, em degraus */
  base: Map<string, number>;
  /** altura da sala de resgate, em degraus */
  room: number;
  maxStep: number;
  neighbor: (from: Placed, side: number) => Placed | null;
  /** ladrilhos alcançados em alturas diferentes por caminhos diferentes */
  conflicts: Placed[];
  /** de cima perto demais do de baixo */
  tight: Placed[];
  /** subida e descida coladas */
  peaks: Placed[];
}

/** altura da borda `side`, em degraus acima de `base` */
export const edgeRise = (t: Tile, side: number) => (isRamp(t) && rampSide(t) === side ? 1 : 0);

export function arenaGraph(p: Project): ArenaGraph {
  const cells = new Map<string, Placed[]>();
  const all: Placed[] = [];
  for (const b of p.boards)
    b.tiles.forEach((tile, idx) => {
      if (tile.shape === "empty") return;
      const at = { boardId: b.id, idx, x: b.col + (idx % 3), y: b.row + Math.floor(idx / 3) };
      const list: Placed[] = [{ ...at, tile, layer: 0 }];
      if (tile.over) list.push({ ...at, tile: tile.over, layer: 1 });
      cells.set(`${at.x},${at.y}`, list);
      all.push(...list);
    });

  const base = new Map<string, number>();
  const heightAt = (a: Placed, side: number) => (base.get(placedKey(a)) ?? 0) + edgeRise(a.tile, side);

  function neighbor(from: Placed, side: number): Placed | null {
    if (terminalSide(from.tile) === side) return null;
    const [dx, dy] = DIRS[side];
    const back = (side + 2) % 4;
    const list = (cells.get(`${from.x + dx},${from.y + dy}`) ?? []).filter((n) => connections(n.tile).includes(back) && terminalSide(n.tile) !== back);
    if (list.length < 2) return list[0] ?? null;
    // os dois andares têm linha nessa borda: segue o que está na mesma altura
    const h = heightAt(from, side);
    const match = list.find((n) => base.has(placedKey(n)) && heightAt(n, back) === h);
    return match ?? list[h >= UNDERPASS_STEPS ? 1 : 0];
  }

  const conflicts: Placed[] = [];
  let room = null as number | null;

  /** espalha a altura a partir de `seed`; devolve os ladrilhos do trecho */
  function flood(seed: Placed, h: number): Placed[] {
    const group = [seed];
    base.set(placedKey(seed), h);
    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      for (const side of connections(a.tile)) {
        const n = neighbor(a, side);
        if (!n) continue;
        const back = (side + 2) % 4;
        const want = heightAt(a, side) - edgeRise(n.tile, back);
        const have = base.get(placedKey(n));
        if (have === undefined) {
          base.set(placedKey(n), want);
          group.push(n);
        } else if (have !== want && !conflicts.includes(n)) conflicts.push(n);
      }
      // a sala liga a fita prata à preta, na mesma altura
      if (a.tile.shape === "silver" || a.tile.shape === "black") {
        const hr = base.get(placedKey(a))!;
        if (room === null) {
          room = hr;
          for (const other of all.filter((o) => o !== a && (o.tile.shape === "silver" || o.tile.shape === "black")))
            if (!base.has(placedKey(other))) {
              base.set(placedKey(other), hr);
              group.push(other);
            }
        } else if (room !== hr && !conflicts.includes(a)) conflicts.push(a);
      }
    }
    return group;
  }

  const seeds = [...all.filter((a) => a.tile.shape === "start"), ...all.filter((a) => a.tile.shape === "silver"), ...all.filter((a) => a.layer === 0), ...all];
  for (const s of seeds) {
    if (base.has(placedKey(s))) continue;
    const hadRoom = room !== null;
    const under = s.layer === 1 ? (base.get(`${s.x},${s.y},0`) ?? 0) : 0;
    const group = flood(s, s.layer === 1 ? under + UNDERPASS_STEPS : 0);
    // trajeto que desce abaixo da partida: a partida é que fica no alto
    const low = Math.min(...group.map((a) => base.get(placedKey(a))!));
    if (low < 0) {
      for (const a of group) base.set(placedKey(a), base.get(placedKey(a))! - low);
      if (!hadRoom && room !== null) room -= low;
    }
  }

  const tight = all.filter((a) => {
    if (a.layer === 0) return false;
    const under = cells.get(`${a.x},${a.y}`)![0];
    return base.get(placedKey(a))! < base.get(placedKey(under))! + (isRamp(under.tile) ? 1 : 0) + UNDERPASS_STEPS;
  });

  const peaks = all.filter((a) => {
    if (!isRamp(a.tile)) return false;
    return connections(a.tile).some((side) => {
      const n = neighbor(a, side);
      // as duas bordas que se tocam são altas (pico) ou baixas (vale)
      return !!n && isRamp(n.tile) && edgeRise(a.tile, side) === edgeRise(n.tile, (side + 2) % 4);
    });
  });

  const maxStep = Math.max(0, room ?? 0, ...all.map((a) => base.get(placedKey(a))! + (isRamp(a.tile) ? 1 : 0)));
  return { all, base, room: room ?? 0, maxStep, neighbor, conflicts, tight, peaks };
}

/** altura de cada ladrilho em cm, por tablado, índice e andar (para mostrar no mapa) */
export function heightsCm(p: Project): Map<string, number> {
  const g = arenaGraph(p);
  return new Map(g.all.map((a) => [`${a.boardId}:${a.idx}:${a.layer}`, (g.base.get(placedKey(a))! * STEP_MM) / 10]));
}

/* ------------------------------------------------------------------ */
/*                               trajeto                              */
/* ------------------------------------------------------------------ */

export interface RouteStep {
  at: Placed;
  /** lado por onde entra e sai; `null` no começo e no fim */
  from: number | null;
  to: number | null;
}

/** menor caminho pela linha entre dois ladrilhos */
function trace(g: ArenaGraph, a: Placed, b: Placed): RouteStep[] | null {
  type N = { at: Placed; group: number; from: number | null; prev: N | null; out: number | null };
  const seen = new Set<string>();
  const queue: N[] = sideGroups(a.tile).map((_, group) => ({ at: a, group, from: null, prev: null, out: null }));
  while (queue.length) {
    const n = queue.shift()!;
    if (n.at === b) {
      const path: RouteStep[] = [];
      for (let c: N | null = n; c; c = c.prev) path.unshift({ at: c.at, from: c.from, to: c.out });
      return path;
    }
    for (const side of sideGroups(n.at.tile)[n.group]) {
      if (side === n.from) continue;
      const next = g.neighbor(n.at, side);
      if (!next) continue;
      const back = (side + 2) % 4;
      const group = sideGroups(next.tile).findIndex((s) => s.includes(back));
      const k = `${placedKey(next)}#${group}`;
      if (group < 0 || seen.has(k)) continue;
      seen.add(k);
      queue.push({ at: next, group, from: back, prev: { ...n, out: side }, out: null });
    }
  }
  return null;
}

/** partida → fita prata e fita preta → chegada; `null` no trecho que não fecha */
export function mainRoute(g: ArenaGraph): { before: RouteStep[] | null; after: RouteStep[] | null; /** arena de treino: a partida liga direto à chegada, sem sala */ direct: RouteStep[] | null } {
  const one = (shape: Tile["shape"]) => g.all.find((a) => a.tile.shape === shape);
  const [start, silver, black, finish] = [one("start"), one("silver"), one("black"), one("finish")];
  return {
    before: start && silver ? trace(g, start, silver) : null,
    after: black && finish ? trace(g, black, finish) : null,
    direct: start && finish && !silver && !black ? trace(g, start, finish) : null,
  };
}
