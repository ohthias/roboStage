/**
 * Pistas do simulador a partir do caminho: quem descreve a pista diz por onde a
 * linha passa e o que há em cada ladrilho, e o giro de cada um sai da conta.
 * A pista sorteada usa o mesmo caminho: a mesma semente dá sempre a mesma
 * pista, então o link serve para a turma inteira.
 */
import { defaultProject } from "@/features/quickbrick/arena-builder/lib/project";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { BASE_CONN, DIRS, emptyTile, hazardAllowed, keepHazards } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Hazard, Project, Rot, Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { seeded, type Rng } from "./sim/rng";

export type Cell = [x: number, y: number, shape: Shape, hazards?: Hazard[], /** rampa de descida */ down?: boolean];
export type Boards = [col: number, row: number][];

/** marcação do cruzamento que fica à esquerda de quem chega por cada lado; a da direita é a anterior */
const MARKS = ["markTR", "markR", "markL", "markTL"] as const;
type At = readonly [x: number, y: number, ...rest: unknown[]];
const sideTo = (a: At, b: At) => DIRS.findIndex(([dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);

/** põe o caminho nos tablados; cada ladrilho encosta no anterior */
export function layTrack(name: string, boards: Boards, path: Cell[]): Project {
  const p = { ...defaultProject(), name, roomPos: { col: 11, row: 7 } };
  p.boards = p.boards.map((b, i) => ({ ...b, col: boards[i][0], row: boards[i][1] }));
  path.forEach(([x, y, shape, hazards = [], down], i) => {
    const from = i ? sideTo([x, y], path[i - 1]) : -1;
    const to = i < path.length - 1 ? sideTo([x, y], path[i + 1]) : -1;
    const sides = [from, to].filter((s) => s >= 0);
    const turns = ([0, 1, 2, 3] as Rot[]).filter((r) => sides.every((s) => BASE_CONN[shape].some((c) => (c + r) % 4 === s)));
    // a seta do ladrilho aponta para a frente, ou para o lado alto da rampa
    const ahead = (down ? from : to) as Rot;
    const rot = shape === "cross" ? 0 : turns.includes(ahead) ? ahead : turns[0];
    if (rot === undefined) throw new Error(`${name}: o ladrilho ${i} (${shape}) não liga com os vizinhos`);
    const tile: Tile = { ...emptyTile(), shape, rot, hazards: keepHazards(shape, hazards) };
    if (shape === "cross" && to === (from + 1) % 4) tile[MARKS[from]] = true;
    if (shape === "cross" && to === (from + 3) % 4) tile[MARKS[(from + 3) % 4]] = true;
    const b = p.boards.find((q) => x >= q.col && x < q.col + 3 && y >= q.row && y < q.row + 3);
    if (!b) throw new Error(`${name}: o ladrilho ${i} está fora dos tablados`);
    b.tiles[(y - b.row) * 3 + (x - b.col)] = tile;
  });
  return p;
}

/* ------------------------------ sorteio ------------------------------ */

export const DRAW_LEVELS = [
  { id: 1, label: "Fácil", note: "Curvas, ondas e uma ou duas falhas na linha." },
  { id: 2, label: "Média", note: "Ângulos retos, lombada, obstáculo e uma subida." },
  { id: 3, label: "Difícil", note: "Pista longa, com cruzamentos, gangorra, obstáculo e subida." },
] as const;
export type DrawLevel = (typeof DRAW_LEVELS)[number]["id"];

const LAYOUTS: Boards[] = [
  [[0, 0], [3, 0], [6, 0]],
  [[0, 0], [3, 0], [3, 3]],
  [[0, 0], [0, 3], [3, 3]],
];
const RECIPE: Record<DrawLevel, { length: [number, number]; ahead: Shape[]; turn: Shape[]; put: Hazard[]; ramps: boolean; crosses: number }> = {
  1: { length: [9, 12], ahead: ["wave", "spike"], turn: ["curve", "curve", "diagonal", "chamfer"], put: ["gap", "gap"], ramps: false, crosses: 0 },
  2: { length: [13, 17], ahead: ["wave", "spike", "zigzag", "dashed"], turn: ["curve", "curve", "corner", "diagonal"], put: ["obstacle", "bump", "gap", "gap"], ramps: true, crosses: 1 },
  3: { length: [18, 23], ahead: ["zigzag", "chevron", "steps", "dashed"], turn: ["curve", "corner", "chamfer", "jog"], put: ["obstacle", "seesaw", "bump", "bump", "gap", "gap"], ramps: true, crosses: 3 },
};

const one = <T,>(list: readonly T[], rand: Rng) => list[Math.floor(rand() * list.length)];
const shuffle = <T,>(list: readonly T[], rand: Rng) => list.map((v) => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/** caminho que não se cruza, do tamanho pedido, dentro dos tablados */
function walk(boards: Boards, length: number, rand: Rng): [number, number][] | null {
  const inside = (x: number, y: number) => boards.some(([c, r]) => x >= c && x < c + 3 && y >= r && y < r + 3);
  const cells = boards.flatMap(([c, r]) => Array.from({ length: 9 }, (_, i): [number, number] => [c + (i % 3), r + Math.floor(i / 3)]));
  const path: [number, number][] = [one(cells, rand)];
  const used = new Set([path[0].join()]);
  let budget = 4000;
  const grow = (): boolean => {
    if (path.length === length) return true;
    if (!budget--) return false;
    const [x, y] = path[path.length - 1];
    // mais retas que curvas: sobra lugar para os elementos
    const ways = shuffle(DIRS, rand);
    const back = path[path.length - 2];
    if (back && rand() < 0.6) ways.unshift([x - back[0], y - back[1]]);
    for (const [dx, dy] of ways) {
      const next: [number, number] = [x + dx, y + dy];
      if (!inside(...next) || used.has(next.join())) continue;
      path.push(next);
      used.add(next.join());
      if (grow()) return true;
      path.pop();
      used.delete(next.join());
    }
    return false;
  };
  return grow() ? path : null;
}

function attempt(level: DrawLevel, rand: Rng): Project | null {
  const r = RECIPE[level];
  const boards = one(LAYOUTS, rand);
  const way = walk(boards, r.length[0] + Math.floor(rand() * (r.length[1] - r.length[0] + 1)), rand);
  if (!way) return null;
  const last = way.length - 1;
  const straight = (i: number) => i > 0 && i < last && sideTo(way[i], way[i + 1]) === (sideTo(way[i], way[i - 1]) + 2) % 4;
  const path = way.map(([x, y], i): Cell => [x, y, i === 0 ? "start" : i === last ? "finish" : straight(i) ? "straight" : one(r.turn, rand), []]);
  // ladrilhos já ocupados: não recebem outro elemento
  const taken = new Set([0, last]);
  const free = (ok: (i: number) => boolean) => shuffle(path.map((_, i) => i), rand).find((i) => !taken.has(i) && ok(i));

  if (r.ramps) {
    // sobe, anda no alto e desce: duas retas separadas por pelo menos um ladrilho plano
    const flats = path.flatMap((_, i) => (straight(i) && i > 1 && i < last - 1 ? [i] : []));
    const pairs = flats.flatMap((a) => flats.filter((b) => b > a + 1 && b < a + 7).map((b) => [a, b] as const));
    if (!pairs.length) return null;
    const [up, down] = one(pairs, rand);
    path[up][3] = ["ramp"];
    path[down][3] = ["ramp"];
    path[down][4] = true;
    for (let i = up - 1; i <= down + 1; i++) taken.add(i);
  }
  const busy = new Set(way.map(String));
  const inside = (x: number, y: number) => boards.some(([c, q]) => x >= c && x < c + 3 && y >= q && y < q + 3);
  /** o robô contorna pela direita: o lado precisa de tablado livre, sem outra linha que o engane */
  const detour = (i: number) => {
    const [dx, dy] = DIRS[(sideTo(way[i], way[i + 1]) + 1) % 4];
    // e chega alinhado: uma reta antes e outra depois
    return straight(i - 1) && straight(i + 1) && [i - 1, i, i + 1].every((n) => inside(way[n][0] + dx, way[n][1] + dy)) && [i, i + 1].every((n) => !busy.has(String([way[n][0] + dx, way[n][1] + dy])));
  };
  for (const h of r.put) {
    // antes do gap vêm pelo menos 5 cm de linha reta (manual, p. 28)
    // quem desvia ou balança precisa de pista reta antes e depois
    const roomy = h === "obstacle" || h === "seesaw";
    const i = free((n) => (roomy ? straight(n) && !path[n - 1][3]!.length && !path[n + 1][3]!.length && n > 1 && n < last - 1 && (h !== "obstacle" || detour(n)) : h === "gap" ? straight(n) : hazardAllowed(path[n][2], h)));
    if (i === undefined) return null;
    path[i][3] = [h];
    for (const n of roomy ? [i - 1, i, i + 1] : [i]) taken.add(n);
  }
  for (let n = 0; n < r.crosses; n++) {
    const i = free((k) => k > 1 && k < last - 1 && !path[k - 1][3]!.length);
    if (i === undefined) break;
    path[i][2] = "cross";
    taken.add(i);
  }
  for (let n = 0; n < level + 1; n++) {
    const i = free(straight);
    if (i === undefined) break;
    path[i][2] = one(r.ahead, rand);
    taken.add(i);
  }
  const p = layTrack("Pista sorteada", boards, path);
  // a sala não faz parte do treino; qualquer outro problema pede outro sorteio
  return analyzePath(p).checks.some((c) => c.level !== "ok" && c.level !== "info" && !/fita|sala|ligada direto/i.test(c.text)) ? null : p;
}

/** a mesma semente e o mesmo nível dão sempre a mesma pista */
export function drawTrack(level: DrawLevel, seed: number): Project {
  for (let n = 0; n < 400; n++) {
    const p = attempt(level, seeded(seed * 400 + n));
    if (p) return { ...p, name: `Pista sorteada ${DRAW_LEVELS[level - 1].label.toLowerCase()}, nº ${seed}` };
  }
  throw new Error("Nenhuma pista saiu deste sorteio.");
}
export const MAX_DRAW = 9999;
const KEY = /^gen:([123]):(\d{1,4})$/;
export const drawKey = (level: DrawLevel, seed: number) => `gen:${level}:${seed}`;
export function parseDraw(key: string): { level: DrawLevel; seed: number } | null {
  const m = KEY.exec(key);
  return m ? { level: Number(m[1]) as DrawLevel, seed: Number(m[2]) } : null;
}
