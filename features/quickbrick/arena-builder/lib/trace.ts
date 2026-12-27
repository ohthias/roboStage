/**
 * Traçar a linha arrastando: a pessoa passa por cima dos ladrilhos e cada um
 * vira reta, curva ou interseção conforme por onde o traço entra e sai. Partida,
 * chegada e fitas continuam no lugar e só giram para receber a linha.
 */
import { connections, emptyTile, setShape } from "./tiles";
import type { Project, Rot, Shape, Tile } from "./types";

export interface Spot {
  x: number;
  y: number;
}
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export const boardAt = (p: Project, { x, y }: Spot) => p.boards.find((b) => x >= b.col && x < b.col + 3 && y >= b.row && y < b.row + 3) ?? null;
const tileAt = (p: Project, s: Spot): Tile | null => {
  const b = boardAt(p, s);
  return b ? b.tiles[(s.y - b.row) * 3 + (s.x - b.col)] : null;
};
const sideTo = (a: Spot, b: Spot) => STEP.findIndex(([dx, dy]) => a.x + dx === b.x && a.y + dy === b.y);

/** acrescenta uma posição ao traço; voltar sobre ele desfaz, e um salto é preenchido em L */
export function extendStroke(p: Project, stroke: Spot[], to: Spot): Spot[] {
  if (!boardAt(p, to)) return stroke;
  const last = stroke[stroke.length - 1];
  if (!last) return [to];
  if (last.x === to.x && last.y === to.y) return stroke;
  const before = stroke[stroke.length - 2];
  if (before && before.x === to.x && before.y === to.y) return stroke.slice(0, -1);
  const out = [...stroke];
  let at = last;
  const wide = Math.abs(to.x - last.x) >= Math.abs(to.y - last.y);
  while (at.x !== to.x || at.y !== to.y) {
    const [dx, dy] = [Math.sign(to.x - at.x), Math.sign(to.y - at.y)];
    const next = (wide && dx) || !dy ? { x: at.x + dx, y: at.y } : { x: at.x, y: at.y + dy };
    // o arraste rápido passou por fora dos tablados: espera voltar a um vizinho
    if (!boardAt(p, next)) return stroke;
    out.push(next);
    at = next;
  }
  return out;
}

/** ladrilho com linha exatamente nestes lados */
function shapeFor(sides: number[]): { shape: Shape; rot: Rot } {
  const s = [...new Set(sides)].sort();
  if (s.length >= 4) return { shape: "cross", rot: 0 };
  if (s.length === 3) return { shape: "tee", rot: [0, 1, 2, 3].find((k) => !s.includes(k)) as Rot };
  if (s.length === 1 || (s[1] - s[0]) % 2 === 0) return { shape: "straight", rot: (s[0] % 2) as Rot };
  return { shape: "curve", rot: (s[0] === 0 && s[1] === 3 ? 3 : s[0]) as Rot };
}

/** peças que marcam lugar: giram, mas não viram linha comum; `side` = onde a linha chega com rotação 0 */
const FIXED: Partial<Record<Shape, number>> = { start: 0, finish: 2, silver: 2, black: 2 };

/** a arena com o traço desenhado; `base` é a de antes do gesto */
export function traceLine(base: Project, stroke: Spot[]): Project {
  if (stroke.length < 2) return base;
  const key = (s: Spot) => `${s.x},${s.y}`;
  const drawn = new Map<string, Set<number>>();
  stroke.forEach((s, i) => {
    const set = drawn.get(key(s)) ?? new Set<number>();
    for (const other of [stroke[i - 1], stroke[i + 1]]) if (other) set.add(sideTo(s, other));
    drawn.set(key(s), set);
  });
  const next = new Map<string, Tile>();
  for (const [k, sides] of drawn) {
    const [x, y] = k.split(",").map(Number);
    const old = tileAt(base, { x, y });
    // com dois andares, a linha se edita no painel do ladrilho
    if (!old || old.over) continue;
    const fixed = FIXED[old.shape];
    if (fixed !== undefined) {
      next.set(k, { ...old, rot: (([...sides][0] - fixed + 4) % 4) as Rot });
      continue;
    }
    // o que já estava ligado a um vizinho continua: o traço vira interseção
    const kept = connections(old).filter((side) => {
      const n = { x: x + STEP[side][0], y: y + STEP[side][1] };
      const t = tileAt(base, n);
      return !!t && connections(t).includes((side + 2) % 4) && !drawn.has(key(n));
    });
    const { shape, rot } = shapeFor([...sides, ...kept]);
    const same = old.shape === shape && old.rot % (shape === "straight" ? 2 : 4) === rot;
    next.set(k, same ? old : { ...setShape(old.shape === "empty" ? emptyTile() : old, shape), rot });
  }
  return {
    ...base,
    boards: base.boards.map((b) => ({
      ...b,
      tiles: b.tiles.map((t, i) => next.get(`${b.col + (i % 3)},${b.row + Math.floor(i / 3)}`) ?? t),
    })),
  };
}
