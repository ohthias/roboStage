import { describe, expect, it } from "vitest";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { materials } from "@/features/quickbrick/arena-builder/lib/materials";
import { bridgeProject, defaultProject, emptyBoard, sampleProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { analyzeRescue } from "@/features/quickbrick/arena-builder/lib/analysis";
import { connections, emptyTile, hazardAllowed } from "@/features/quickbrick/arena-builder/lib/tiles";
import { extendStroke, traceLine, type Spot } from "@/features/quickbrick/arena-builder/lib/trace";
import { shuffleArena } from "@/features/quickbrick/arena-builder/lib/variation";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";

const blank = (): Project => ({ ...defaultProject(), boards: [emptyBoard(1, 0, 0), emptyBoard(2, 3, 0), emptyBoard(3, 0, 3)], roomPos: { col: 6, row: 5 } });
const at = (p: Project, x: number, y: number): Tile => {
  const b = p.boards.find((q) => x >= q.col && x < q.col + 3 && y >= q.row && y < q.row + 3)!;
  return b.tiles[(y - b.row) * 3 + (x - b.col)];
};
const draw = (p: Project, ...spots: [number, number][]) => traceLine(p, spots.reduce<Spot[]>((s, [x, y]) => extendStroke(p, s, { x, y }), []));
const seeded = (seed: number) => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
  return seed / 4294967296;
};

describe("traçar a linha", () => {
  it("retas e curvas saem do caminho do ponteiro, de um tablado para o outro", () => {
    const p = draw(blank(), [0, 0], [4, 0], [4, 2]);
    expect([at(p, 0, 0), at(p, 3, 0), at(p, 4, 0), at(p, 4, 1)].map((t) => [t.shape, t.rot])).toEqual([["straight", 1], ["straight", 1], ["curve", 2], ["straight", 0]]);
    // cada ladrilho do meio liga nos dois vizinhos
    expect(connections(at(p, 4, 0)).sort()).toEqual([2, 3]);
  });
  it("as quatro curvas ficam ligadas dos dois lados", () => {
    const p = draw(blank(), [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [0, 0], [1, 0]);
    for (const [x, y, sides] of [[2, 0, [2, 3]], [2, 2, [0, 3]], [0, 2, [0, 1]], [0, 0, [1, 2]]] as [number, number, number[]][]) {
      expect(at(p, x, y).shape).toBe("curve");
      expect(connections(at(p, x, y)).sort()).toEqual(sides);
    }
  });
  it("cruzar uma linha vira interseção; encostar nela vira T", () => {
    const line = draw(blank(), [0, 1], [5, 1]);
    expect(at(draw(line, [1, 0], [1, 2]), 1, 1).shape).toBe("cross");
    const tee = at(draw(line, [1, 0], [1, 1]), 1, 1);
    expect(tee.shape).toBe("tee");
    expect(connections(tee).sort()).toEqual([0, 1, 3]);
  });
  it("voltar sobre o traço desfaz, e partida e chegada só giram", () => {
    const p = blank();
    p.boards[0].tiles[0] = { ...emptyTile(), shape: "start" };
    p.boards[0].tiles[8] = { ...emptyTile(), shape: "finish" };
    const stroke = ([[0, 0], [1, 0], [2, 0], [1, 0]] as const).reduce<Spot[]>((s, [x, y]) => extendStroke(p, s, { x, y }), []);
    expect(stroke).toHaveLength(2);
    const done = draw(p, [0, 0], [2, 0], [2, 2]);
    expect(at(done, 0, 0)).toMatchObject({ shape: "start", rot: 1 });
    expect(connections(at(done, 0, 0))).toEqual([1]);
    expect(connections(at(done, 2, 2))).toEqual([0]);
  });
});

describe("sortear variação", () => {
  it.each([["exemplo", sampleProject], ["ponte", bridgeProject]] as const)("%s: mantém a pontuação máxima, o trajeto e uma arena sem erros", (_n, make) => {
    const base = make();
    const before = analyzePath(base);
    let moved = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const p = shuffleArena(base, seeded(seed));
      const after = analyzePath(p);
      expect(after.total).toBe(before.total);
      expect(after.score).toEqual(before.score);
      expect(after.checks.filter((c) => c.level === "error")).toEqual([]);
      expect(analyzeRescue(p.rescue).filter((c) => c.level === "error")).toEqual([]);
      expect(p.boards.map((b) => b.tiles.map((t) => [t.shape, t.rot]))).toEqual(base.boards.map((b) => b.tiles.map((t) => [t.shape, t.rot])));
      if (JSON.stringify(p.boards) !== JSON.stringify(base.boards)) moved++;
    }
    expect(moved).toBeGreaterThan(40);
  });
});

describe("folha de montagem", () => {
  it("conta fita, placas, pilares e elementos da arena", () => {
    const list = Object.fromEntries(materials(bridgeProject()).map((m) => [m.id, m]));
    expect(list.tablado.amount).toBe("3");
    expect(list.placa.detail).toContain("4 rampas");
    expect(list.pilar.detail).toMatch(/\d+ de 25,5 cm/);
    expect(list.preta.amount).toMatch(/^[3-6],?\d* m$/);
    expect(list.parede.amount).toBe("3,1 m");
    expect(materials(defaultProject()).some((m) => m.id === "preta")).toBe(false);
  });
});

describe("regras de 2026", () => {
  it("o obstáculo pode ficar em curva e aparece em cima da linha", () => {
    expect(hazardAllowed("curve", "obstacle")).toBe(true);
    expect(hazardAllowed("tee", "obstacle")).toBe(false);
    const p = sampleProject();
    p.boards[0].tiles[8] = { ...p.boards[0].tiles[8], hazards: ["obstacle"] };
    const o = arenaToStage(p).spec.objects.filter((x) => x.name === "Obstáculo");
    expect(o).toHaveLength(2);
    expect(o.some((x) => x.rot % 90 !== 0)).toBe(true);
  });
  it("a etapa vai no arquivo e a Regional continua sendo o padrão", () => {
    expect(sanitizeProject({ ...sampleProject(), stage: "nacional" })!.stage).toBe("nacional");
    expect(sanitizeProject({ ...sampleProject(), stage: "x" })).not.toHaveProperty("stage");
  });
});
