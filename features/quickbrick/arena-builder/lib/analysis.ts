import { boardsOverlap, collides, roomRect } from "./project";
import {
  roomCols,
  roomRows,
  doorBlocksCorner,
  doorCenter,
  inTriangle,
  roomH,
  roomW,
  wallCells,
} from "./rescue";
import { arenaGraph, isRamp, placedKey, STEP_MM, UNDERPASS_STEPS, type ArenaGraph, type Placed } from "./elevation";
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import { isJunction, junctionCount, sideGroups, terminalSide } from "./tiles";
import type { Door, Project, Rescue, Tile, Wall } from "./types";

export type Level = "ok" | "warn" | "error" | "info";
/** ladrilho apontado por uma checagem (tablado + índice 0–8) */
export interface CellRef {
  boardId: number;
  idx: number;
}

export interface Check {
  level: Level;
  text: string;
  /** ladrilhos envolvidos, para destacar no mapa */
  cells?: CellRef[];
}

export interface ScoreLine {
  label: string;
  count: number;
  each: number;
  points: number;
}

export interface Analysis {
  score: ScoreLine[];
  total: number;
  tileCount: number;
  checks: Check[];
}

const refOf = (a: Placed): CellRef => ({ boardId: a.boardId, idx: a.idx });
const uniqRefs = (list: Placed[]): CellRef[] => {
  const seen = new Set<string>();
  return list.filter((a) => !seen.has(`${a.boardId}:${a.idx}`) && seen.add(`${a.boardId}:${a.idx}`)).map(refOf);
};

interface Node {
  at: Placed;
  /** índice do trecho de linha dentro do ladrilho (ver sideGroups) */
  group: number;
}

interface Reach {
  /** ladrilhos alcançados (`placedKey`) */
  cells: Set<string>;
  /** trechos alcançados, chave `x,y,andar#trecho` */
  nodes: Map<string, Node>;
}

/** percorre a linha a partir de um ladrilho, respeitando trechos independentes */
function reach(g: ArenaGraph, start: Placed): Reach {
  const cells = new Set<string>();
  const nodes = new Map<string, Node>();
  const queue: Node[] = [];
  const visit = (at: Placed, group: number) => {
    const k = `${placedKey(at)}#${group}`;
    if (group < 0 || nodes.has(k)) return;
    const node = { at, group };
    nodes.set(k, node);
    cells.add(placedKey(at));
    queue.push(node);
  };
  sideGroups(start.tile).forEach((_, g) => visit(start, g));
  while (queue.length) {
    const { at, group } = queue.shift()!;
    for (const s of sideGroups(at.tile)[group]) {
      const n = g.neighbor(at, s);
      if (!n) continue;
      const back = (s + 2) % 4;
      visit(n, sideGroups(n.tile).findIndex((sides) => sides.includes(back)));
    }
  }
  return { cells, nodes };
}

/** pontos do percurso com as duas vivas e a morta entregues na ordem certa: × 1,3³, para cima */
export const withRescue = (total: number) => Math.ceil((total * 2197) / 1000 - 1e-9);

/** comprimento máximo do gap, cm: cada etapa tem o seu manual */
export const gapLimitCm = (p: Pick<Project, "level" | "stage">) => (p.stage === "nacional" ? SPECS.gap.maxCm[p.level] : p.level === 2 ? 15 : 10);

export function analyzePath(p: Project): Analysis {
  const g = arenaGraph(p);
  const all = g.all;
  const checks: Check[] = [];

  const count = (f: (t: Tile) => boolean) => all.filter((a) => f(a.tile)).length;
  const hz = (h: string) => count((t) => t.hazards.includes(h as never));

  // interseções e becos: o círculo tem duas junções, o "Fim em T" é um beco
  const nInter = all.reduce((n, a) => n + junctionCount(a.tile.shape), 0);
  const nFinish = count((t) => t.shape === "finish");

  const score: ScoreLine[] = [
    { label: "Interseção / beco sem saída", count: nInter, each: 10, points: nInter * 10 },
    { label: "Gangorra", count: hz("seesaw"), each: 20, points: hz("seesaw") * 20 },
    { label: "Obstáculo", count: hz("obstacle"), each: 20, points: hz("obstacle") * 20 },
    { label: "Ladrilho com gap", count: hz("gap"), each: 10, points: hz("gap") * 10 },
    { label: "Ladrilho de rampa", count: hz("ramp"), each: 10, points: hz("ramp") * 10 },
    { label: "Ladrilho com lombada", count: hz("bump"), each: 10, points: hz("bump") * 10 },
    { label: "Passagem", count: hz("passage"), each: 0, points: 0 },
    { label: "Ladrilho de chegada", count: nFinish, each: 60, points: nFinish ? 60 : 0 },
  ];
  const total = score.reduce((s, l) => s + l.points, 0);

  // tablados sobrepostos
  const overlap = p.boards.some((a, i) => p.boards.some((b, j) => j > i && boardsOverlap(a, b)));
  checks.push(
    overlap
      ? { level: "error", text: "Há tablados sobrepostos." }
      : { level: "ok", text: "3 tablados 3×3 posicionados sem sobreposição." },
  );
  checks.push(
    collides(p, roomRect(p))
      ? { level: "error", text: "A sala de resgate está sobreposta a um tablado." }
      : { level: "ok", text: "Sala de resgate posicionada sem sobreposição." },
  );

  // elementos obrigatórios
  const starts = all.filter((a) => a.tile.shape === "start");
  const finishes = all.filter((a) => a.tile.shape === "finish");
  const silvers = all.filter((a) => a.tile.shape === "silver");
  const blacks = all.filter((a) => a.tile.shape === "black");
  const need = (label: string, list: Placed[], missing: string) =>
    checks.push(
      list.length === 1
        ? { level: "ok", text: `${label} no lugar.`, cells: uniqRefs(list) }
        : { level: "error", text: list.length ? `Há ${list.length} ladrilhos de ${label.toLowerCase()}. Deixe só um.` : missing, cells: uniqRefs(list) },
    );
  need("Partida", starts, "Falta a partida.");
  need("Chegada", finishes, "Falta a chegada.");
  need("Fita prata", silvers, "Falta a fita prata, na entrada da sala.");
  need("Fita preta", blacks, "Falta a fita preta, na saída da sala.");


  // fitas prata/preta encostadas nas portas da sala
  const facing: Record<Wall, number> = { N: 2, S: 0, E: 3, W: 1 };
  const outside = (d: Door) => {
    const w = roomCols(p.rescue);
    const h = roomRows(p.rescue);
    const { col, row } = p.roomPos;
    switch (d.wall) {
      case "N":
        return { x: col + d.cell, y: row - 1 };
      case "S":
        return { x: col + d.cell, y: row + h };
      case "E":
        return { x: col + w, y: row + d.cell };
      case "W":
        return { x: col - 1, y: row + d.cell };
    }
  };
  for (const [tileList, door, name] of [
    [silvers, p.rescue.entrance, "prata"],
    [blacks, p.rescue.exit, "preta"],
  ] as const) {
    if (tileList.length !== 1) continue;
    const t = tileList[0];
    const o = outside(door);
    const ok = t.x === o.x && t.y === o.y && t.tile.rot === facing[door.wall];
    checks.push(
      ok
        ? { level: "ok", text: `Ladrilho da fita ${name} está junto à ${name === "prata" ? "entrada" : "saída"} da sala.`, cells: [refOf(t)] }
        : {
            level: "warn",
            cells: [refOf(t)],
            text: `O ladrilho da fita ${name} não está encostado na ${name === "prata" ? "entrada" : "saída"} da sala (posição ou giro diferentes da porta).`,
          },
    );
  }

  // mínimo de 8 ladrilhos fora partida/chegada
  const tileCount = count((t) => t.shape !== "start" && t.shape !== "finish");
  checks.push(
    tileCount >= 8
      ? { level: "ok", text: `${tileCount} ladrilhos (mínimo de 8, sem partida/chegada).` }
      : {
          level: "warn",
          text: `Apenas ${tileCount} ladrilhos; o manual pede no mínimo 8, sem contar partida e chegada.`,
        },
  );

  // continuidade da linha
  let openLine = 0;
  let openInter = 0;
  const reachedAll = new Map<string, Node>();
  if (starts.length === 1) {
    const { cells: r, nodes } = reach(g, starts[0]);
    nodes.forEach((n, k) => reachedAll.set(k, n));
    if (silvers.length === 1) {
      const ok = r.has(placedKey(silvers[0]));
      checks.push(
        ok
          ? { level: "ok", text: "A linha liga a partida à entrada da sala de resgate." }
          : { level: "error", text: "A linha não chega até a fita prata (há interrupção no trajeto de entrada)." },
      );
    }
    if (finishes.length === 1 && r.has(placedKey(finishes[0]))) {
      checks.push({
        level: "error",
        text: "A partida está ligada direto à chegada, sem passar pela sala de resgate.",
        cells: uniqRefs([starts[0], finishes[0]]),
      });
    }
  }
  if (blacks.length === 1) {
    const { cells: r, nodes } = reach(g, blacks[0]);
    nodes.forEach((n, k) => reachedAll.set(k, n));
    if (finishes.length === 1) {
      const ok = r.has(placedKey(finishes[0]));
      checks.push(
        ok
          ? { level: "ok", text: "A linha liga a saída da sala de resgate à chegada." }
          : { level: "error", text: "A linha não liga a fita preta ao ladrilho de chegada." },
      );
    }
  }
  const openLineAt: Placed[] = [];
  const openInterAt: Placed[] = [];
  reachedAll.forEach(({ at: a, group }) => {
    for (const s of sideGroups(a.tile)[group]) {
      if (terminalSide(a.tile) === s) continue;
      if (!g.neighbor(a, s)) {
        if (isJunction(a.tile.shape)) {
          openInter++;
          openInterAt.push(a);
        } else {
          openLine++;
          openLineAt.push(a);
        }
      }
    }
  });
  if (openLine > 0)
    checks.push({ level: "warn", text: openLine === 1 ? "Uma ponta da linha não continua." : `${openLine} pontas da linha não continuam.`, cells: uniqRefs(openLineAt) });
  if (openInter > 0)
    checks.push({
      level: "info",
      text: `${openInter} ${openInter === 1 ? "ramo de interseção termina" : "ramos de interseção terminam"} sem continuar. Vale como beco sem saída.`,
      cells: uniqRefs(openInterAt),
    });

  // ladrilhos com linha que nenhum trajeto alcança (soltos no tablado)
  if (reachedAll.size > 0) {
    const reachedCells = new Set([...reachedAll.values()].map((n) => placedKey(n.at)));
    const loose = all.filter((a) => !reachedCells.has(placedKey(a)));
    if (loose.length > 0)
      checks.push({
        level: "warn",
        text: loose.length === 1 ? "Um ladrilho com linha está fora do trajeto." : `${loose.length} ladrilhos com linha estão fora do trajeto.`,
        cells: uniqRefs(loose),
      });
  }

  // andares: altura do trajeto depois das rampas
  if (all.some((a) => isRamp(a.tile) || a.layer === 1)) {
    const cm = (steps: number) => ((steps * STEP_MM) / 10).toLocaleString("pt-BR");
    if (g.conflicts.length)
      checks.push({
        level: "error",
        text: "O trajeto volta ao mesmo ladrilho em outra altura. Falta uma rampa de subida ou de descida.",
        cells: uniqRefs(g.conflicts),
      });
    if (g.tight.length)
      checks.push({
        level: "error",
        text: `Caminho por cima sem os 25 cm livres por baixo: suba ${UNDERPASS_STEPS} ladrilhos de rampa antes dele.`,
        cells: uniqRefs(g.tight),
      });
    if (g.peaks.length)
      checks.push({
        level: "error",
        text: "Subida e descida coladas: o manual pede ao menos um ladrilho plano entre elas.",
        cells: uniqRefs(g.peaks),
      });
    if (!g.conflicts.length && !g.tight.length && !g.peaks.length && g.maxStep > 0)
      checks.push({ level: "ok", text: `Andares certos: o trajeto chega a ${cm(g.maxStep)} cm de altura.` });
  }

  // "Fim em T" sem as duas marcações verdes: o robô não sabe que deve voltar
  const deadEndList = all.filter((a) => a.tile.shape === "deadEnd" && !(a.tile.markL && a.tile.markR));
  const deadEnds = deadEndList.length;
  if (deadEnds > 0)
    checks.push({
      level: "info",
      text: `${deadEnds} "Fim em T" sem as duas marcações verdes de beco sem saída.`,
      cells: uniqRefs(deadEndList),
    });

  // novidade do manual nacional de 2026 (p. 27 e 73)
  const bent = all.filter((a) => a.tile.hazards.includes("obstacle") && a.tile.shape !== "straight");
  if (bent.length && p.stage !== "nacional")
    checks.push({ level: "warn", text: "Obstáculo em curva é regra do manual da Nacional. Confira se vale na sua etapa.", cells: uniqRefs(bent) });
  if (hz("gap")) checks.push({ level: "info", text: `Gaps de até ${gapLimitCm(p)} cm nesta etapa e nível, com pelo menos 5 cm de linha reta antes.` });

  // tablados vazios
  p.boards.forEach((b) => {
    if (b.tiles.every((t) => t.shape === "empty"))
      checks.push({ level: "info", text: `Tablado ${b.id} está vazio.` });
  });

  return { score, total, tileCount, checks };
}

function doorSpan(r: Rescue, d: Door): [number, number] {
  const c = doorCenter(d);
  return [c - r.doorWidth / 2, c + r.doorWidth / 2];
}

export function analyzeRescue(r: Rescue): Check[] {
  const checks: Check[] = [];
  const W = roomW(r);
  const H = roomH(r);
  checks.push({ level: "ok", text: `Sala de resgate ${W} × ${H} cm (${r.size.replace("x", " × ")} ladrilhos).` });

  for (const [name, d] of [
    ["Entrada", r.entrance],
    ["Saída", r.exit],
  ] as const) {
    if (d.cell >= wallCells(r, d.wall))
      checks.push({ level: "error", text: `${name} fora da parede.` });
  }

  if (r.entrance.wall === r.exit.wall) {
    const [a1, a2] = doorSpan(r, r.entrance);
    const [b1, b2] = doorSpan(r, r.exit);
    if (a1 < b2 && b1 < a2)
      checks.push({ level: "error", text: "Entrada e saída estão sobrepostas." });
  }

  if (r.green === r.red) checks.push({ level: "error", text: "As áreas verde e vermelha estão no mesmo canto." });
  for (const [name, c] of [
    ["verde", r.green],
    ["vermelha", r.red],
  ] as const) {
    if ([r.entrance, r.exit].some((d) => doorBlocksCorner(r, d, c)))
      checks.push({
        level: "error",
        text: `A área ${name} fica num canto com entrada/saída (use um canto livre).`,
      });
  }

  const alive = r.victims.filter((v) => v.kind === "alive").length;
  const dead = r.victims.filter((v) => v.kind === "dead").length;
  checks.push(
    alive === 2 && dead === 1
      ? { level: "ok", text: "2 vítimas vivas (prata) e 1 morta (preta)." }
      : { level: "error", text: "São necessárias exatamente 2 vítimas vivas e 1 morta." },
  );
  const inZone = r.victims.filter((v) => [r.green, r.red].some((c) => inTriangle(r, c, v.x, v.y)));
  if (inZone.length)
    checks.push({ level: "warn", text: "Há vítima já dentro de uma área de resgate." });

  checks.push({
    level: "info",
    text: "Resgate: vítima viva na área verde ×1,3 · vítima morta na área vermelha ×1,3.",
  });
  return checks;
}