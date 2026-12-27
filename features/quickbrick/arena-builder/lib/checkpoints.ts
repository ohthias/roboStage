/**
 * Checkpoints da arena. No evento quem escolhe é a organização, em ladrilhos
 * sem elemento que pontua (Manual 2026, p. 46). Aqui eles saem do trajeto
 * (automático) ou dos ladrilhos marcados pela pessoa (manual).
 */
import type { Ride } from "./arena-stage";
import { junctionCount, type Layer } from "./tiles";
import type { Project, Tile } from "./types";

/** no máximo três por arena, sem contar a partida */
export const MAX_CHECKPOINTS = 3;
/** distância mínima entre dois automáticos, em ladrilhos */
const SPACING = 4;

export interface TileRef {
  boardId: number;
  idx: number;
  layer: Layer;
}
export const tileKey = (t: TileRef) => `${t.boardId}:${t.idx}:${t.layer}`;

export const canBeCheckpoint = (t: Tile) => t.shape !== "empty" && t.shape !== "start" && t.shape !== "finish" && !t.hazards.length && junctionCount(t.shape) === 0;

/** o último ladrilho possível antes da chegada e os outros espalhados por igual até ele */
function automatic(ride: Ride): number[] {
  const free = ride.tiles.flatMap((t, i) => (i > 0 && canBeCheckpoint(t.at.tile) ? [i] : []));
  const last = free[free.length - 1];
  if (last === undefined) return [];
  const n = Math.min(MAX_CHECKPOINTS, Math.max(1, Math.round(last / SPACING)));
  const out = new Set<number>();
  for (let k = 1; k <= n; k++) {
    const want = (last * k) / n;
    out.add(free.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)));
  }
  return [...out];
}

/** índices em `ride.tiles`, na ordem do trajeto */
export function checkpointIndexes(p: Project, ride: Ride): number[] {
  if (p.checkpoints !== "manual") return automatic(ride);
  const seen = new Set<string>();
  const marked = ride.tiles.flatMap(({ at }, i) => {
    const k = tileKey(at);
    if (!at.tile.checkpoint || !canBeCheckpoint(at.tile) || seen.has(k)) return [];
    seen.add(k);
    return [i];
  });
  return marked.slice(0, MAX_CHECKPOINTS);
}

/** ladrilhos marcados à mão que ainda podem ser checkpoint, no trajeto ou não */
export const markedTiles = (p: Project): string[] =>
  p.checkpoints !== "manual"
    ? []
    : p.boards.flatMap((b) => b.tiles.flatMap((t, idx) => ([t, t.over] as const).flatMap((x, layer) => (x?.checkpoint && canBeCheckpoint(x) ? [tileKey({ boardId: b.id, idx, layer: layer as Layer })] : []))));

/** a mesma arena com estes checkpoints marcados; `null` volta ao automático */
export function withCheckpoints(p: Project, keys: readonly string[] | null): Project {
  const on = new Set(keys);
  let left = MAX_CHECKPOINTS;
  const mark = (t: Tile, ref: TileRef): Tile => {
    const { checkpoint: _old, over, ...rest } = t;
    return { ...rest, ...(over ? { over: mark(over, { ...ref, layer: 1 }) } : {}), ...(on.has(tileKey(ref)) && canBeCheckpoint(t) && left-- > 0 ? { checkpoint: true } : {}) };
  };
  const { checkpoints: _mode, ...rest } = p;
  return {
    ...rest,
    ...(keys ? { checkpoints: "manual" as const } : {}),
    boards: p.boards.map((b) => ({ ...b, tiles: b.tiles.map((t, idx) => mark(t, { boardId: b.id, idx, layer: 0 })) })),
  };
}
