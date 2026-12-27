/**
 * Checkpoints da arena. No evento quem escolhe é a organização, em ladrilhos
 * sem elemento que pontua (Manual 2026, p. 46). Aqui eles saem do trajeto
 * (automático) ou dos ladrilhos marcados pela pessoa (manual).
 */
import type { Ride } from "./arena-stage";
import { junctionCount, type Layer } from "./tiles";
import type { Project, Tile } from "./types";

/** ladrilhos entre um checkpoint automático e o próximo */
const SPACING = 4;

export interface TileRef {
  boardId: number;
  idx: number;
  layer: Layer;
}
export const tileKey = (t: TileRef) => `${t.boardId}:${t.idx}:${t.layer}`;

export const canBeCheckpoint = (t: Tile) => t.shape !== "empty" && t.shape !== "start" && t.shape !== "finish" && !t.hazards.length && junctionCount(t.shape) === 0;

function automatic(ride: Ride): number[] {
  const out: number[] = [];
  const end = ride.tiles.length - 1;
  const ok = (i: number) => canBeCheckpoint(ride.tiles[i].at.tile);
  let last = 0;
  for (let i = 1; i < end; i++)
    if (ok(i) && i - last >= SPACING) {
      out.push(i);
      last = i;
    }
  // e o último possível antes da chegada
  for (let i = end - 1; i > last; i--)
    if (ok(i)) {
      out.push(i);
      break;
    }
  return out;
}

/** índices em `ride.tiles`, na ordem do trajeto */
export function checkpointIndexes(p: Project, ride: Ride): number[] {
  if (p.checkpoints !== "manual") return automatic(ride);
  const seen = new Set<string>();
  return ride.tiles.flatMap(({ at }, i) => {
    const k = tileKey(at);
    if (!at.tile.checkpoint || !canBeCheckpoint(at.tile) || seen.has(k)) return [];
    seen.add(k);
    return [i];
  });
}

/** a mesma arena com estes checkpoints marcados; `null` volta ao automático */
export function withCheckpoints(p: Project, keys: readonly string[] | null): Project {
  const on = new Set(keys);
  const mark = (t: Tile, ref: TileRef): Tile => {
    const { checkpoint: _old, over, ...rest } = t;
    return { ...rest, ...(over ? { over: mark(over, { ...ref, layer: 1 }) } : {}), ...(on.has(tileKey(ref)) && canBeCheckpoint(t) ? { checkpoint: true } : {}) };
  };
  const { checkpoints: _mode, ...rest } = p;
  return {
    ...rest,
    ...(keys ? { checkpoints: "manual" as const } : {}),
    boards: p.boards.map((b) => ({ ...b, tiles: b.tiles.map((t, idx) => mark(t, { boardId: b.id, idx, layer: 0 })) })),
  };
}
