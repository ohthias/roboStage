import { describe, expect, it } from "vitest";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { arenaToStage, ridePose } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { arenaGraph, DECK_MM, mainRoute, placedKey, RAMP_DEG, STEP_MM, UNDERPASS_STEPS } from "@/features/quickbrick/arena-builder/lib/elevation";
import { bridgeProject, defaultProject, rotateBoard, sampleProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { emptyTile, layerTile, rotateTile, stackTile, swapLayers, withLayer } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project, Rot, Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";

const t = (shape: Shape, rot: Rot = 0, extra: Partial<Tile> = {}): Tile => ({ ...emptyTile(), shape, rot, ...extra });
const ramp = (rot: Rot) => t("straight", rot, { hazards: ["ramp"] });
/** tablados lado a lado; o trecho corre na linha do meio, da esquerda para a direita */
function row(...tiles: Tile[]): Project {
  const p = structuredClone(defaultProject());
  p.boards.forEach((b, i) => {
    b.col = i * 3;
    b.tiles = b.tiles.map((_, k) => (k >= 3 && k < 6 ? (tiles[i * 3 + k - 3] ?? emptyTile()) : emptyTile()));
  });
  return p;
}
const bases = (p: Project) => arenaGraph(p).all.map((a) => arenaGraph(p).base.get(placedKey(a)));
const errors = (p: Project) => analyzePath(p).checks.filter((c) => c.level === "error").map((c) => c.text);

describe("medidas do manual", () => {
  it("a rampa respeita 25° e dois ladrilhos deixam 25 cm livres por baixo", () => {
    expect(RAMP_DEG).toBeLessThanOrEqual(SPECS.ramp.maxAngleDeg);
    expect(UNDERPASS_STEPS * STEP_MM - DECK_MM).toBeGreaterThanOrEqual(250);
  });
});

describe("alturas do trajeto", () => {
  it("depois da rampa, o resto do caminho continua no alto até descer", () => {
    // rampa girada 1 sobe para a direita; girada 3, desce
    expect(bases(row(t("start", 1), ramp(1), t("straight", 1), ramp(3), t("straight", 1)))).toEqual([0, 0, 1, 0, 0]);
  });

  it("se o trajeto começa descendo, a partida é que fica no alto", () => {
    expect(bases(row(t("start", 1), ramp(3), t("straight", 1)))).toEqual([1, 0, 0]);
  });

  it("proíbe subida e descida coladas, mas aceita rampas seguidas", () => {
    const text = "Subida e descida coladas";
    expect(errors(row(t("start", 1), ramp(1), ramp(3))).some((e) => e.startsWith(text))).toBe(true);
    expect(errors(row(t("start", 1), ramp(3), ramp(1))).some((e) => e.startsWith(text))).toBe(true);
    expect(errors(row(t("start", 1), ramp(1), ramp(1))).some((e) => e.startsWith(text))).toBe(false);
  });

  it("acusa volta fechada que não retorna à mesma altura", () => {
    const p = structuredClone(defaultProject());
    // anel 3×3 com uma rampa só
    p.boards[0].tiles = [t("curve", 1), t("straight", 1), t("curve", 2), t("straight"), emptyTile(), ramp(2), t("curve", 0), t("straight", 1), t("curve", 3)];
    expect(errors(p).some((e) => e.includes("outra altura"))).toBe(true);
    p.boards[0].tiles[3] = ramp(2);
    expect(errors(p).some((e) => e.includes("outra altura"))).toBe(false);
  });

  it("arenas antigas com rampa continuam sem erros", () => {
    expect(errors(sampleProject())).toEqual([]);
  });
});

describe("caminho por cima e por baixo", () => {
  const p = bridgeProject();
  const g = arenaGraph(p);

  it("o exemplo com ponte passa em todas as checagens", () => {
    expect(analyzePath(p).checks.filter((c) => c.level === "error" || c.level === "warn")).toEqual([]);
    expect(analyzePath(p).score.find((l) => l.label === "Ladrilho de rampa")!.count).toBe(4);
  });

  it("a linha não troca de andar no cruzamento", () => {
    const { before, after } = mainRoute(g);
    const visits = before!.filter((s) => s.at.x === 3 && s.at.y === 1).map((s) => s.at.layer);
    expect(visits).toEqual([0, 1]);
    expect(after).not.toBeNull();
    expect(g.base.get("3,1,0")).toBe(0);
    expect(g.base.get("3,1,1")).toBe(2);
    expect(g.room).toBe(0);
  });

  it("com uma rampa só, avisa que falta altura", () => {
    const low = structuredClone(p);
    low.boards[2].tiles[2] = t("straight", 2); // tira a segunda subida
    low.boards[0].tiles[1] = t("straight", 1); // e uma descida
    expect(errors(low).some((e) => e.includes("25 cm livres"))).toBe(true);
  });

  it("os andares sobrevivem ao arquivo e ao giro do tablado", () => {
    const back = sanitizeProject(JSON.parse(JSON.stringify(p)))!;
    expect(back.boards[1].tiles[3].over).toMatchObject({ shape: "straight", rot: 0 });
    expect(back.boards.flatMap((b) => b.tiles).filter((x) => x.over)).toHaveLength(1);
    const turned = rotateBoard(p.boards[1]);
    expect(turned.tiles.find((x) => x.over)!.over!.rot).toBe(1);
    const b = structuredClone(p);
    (b.boards[1].tiles[3].over as Tile).over = t("cross");
    expect(sanitizeProject(b)!.boards[1].tiles[3].over!.over).toBeUndefined();
  });
});

describe("edição dos andares", () => {
  const cell = t("curve", 1);
  it("empilha, troca e apaga sem perder o outro ladrilho", () => {
    const s = stackTile(cell, "under");
    expect(s.over).toEqual(cell);
    expect(s).toMatchObject({ shape: "straight", rot: 2 });
    expect(swapLayers(s)).toMatchObject({ shape: "curve", over: { shape: "straight" } });
    expect(withLayer(s, 0, emptyTile())).toEqual(cell);
    expect(withLayer(s, 1, emptyTile()).over).toBeUndefined();
    expect(withLayer(s, 1, rotateTile(layerTile(s, 1), 1)).over!.rot).toBe(2);
    // em posição simples, tanto faz o andar escolhido
    expect(withLayer(cell, 1, t("cross"))).toEqual(t("cross"));
  });
});

describe("arena com ponte em 3D", () => {
  const { decks, spec, ride } = arenaToStage(bridgeProject());

  it("a ponte fica a 27 cm, em pilares nos cantos, e o caminho de baixo no piso", () => {
    expect(decks.find((d) => d.id === "deck-3,1,1")!.top).toEqual([270, 270, 270, 270]);
    expect(decks.some((d) => d.id === "deck-3,1,0")).toBe(false);
    expect(spec.objects.filter((o) => o.id.startsWith("deck-3,1,1-pillar")).map((o) => [o.w, o.d, o.h])).toEqual(Array(4).fill([25, 25, 255]));
  });

  it("cada rampa encosta na altura do vizinho", () => {
    expect(decks.find((d) => d.id === "deck-5,2,0")!.top).toEqual([0, 0, 135, 135]);
    expect(decks.find((d) => d.id === "deck-5,3,0")!.top).toEqual([135, 135, 270, 270]);
    expect(decks.find((d) => d.id === "deck-2,0,0")!.top).toEqual([135, 270, 270, 135]);
  });

  it("o passeio é contínuo, sobe, passa pela ponte e desce", () => {
    const pts = ride!.points;
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i].z - pts[i - 1].z)).toBeLessThan(40);
    // nenhum salto: cada trecho cabe em um oitavo de ladrilho (fora a travessia da sala)
    const jumps = pts.filter((q, i) => i > 0 && q.s - pts[i - 1].s > 45);
    expect(jumps.length).toBeLessThanOrEqual(3);
    expect(Math.max(...pts.map((q) => q.z))).toBe(270);
    expect(pts[0].z).toBe(0);
    expect(pts[pts.length - 1].z).toBe(0);
    const pitches = Array.from({ length: 200 }, (_, i) => ridePose(ride!, (ride!.length * i) / 199).pitch);
    expect(Math.max(...pitches)).toBeCloseTo(RAMP_DEG, 0);
    expect(Math.min(...pitches)).toBeCloseTo(-RAMP_DEG, 0);
  });

  it("a gangorra tomba quando o robô passa do meio", () => {
    const a = arenaToStage(sampleProject());
    expect(a.ride!.seesaws).toHaveLength(1);
    const { id } = a.ride!.seesaws[0];
    const before = a.decks.find((d) => d.id === id)!.top;
    const after = arenaToStage(sampleProject(), new Set([id])).decks.find((d) => d.id === id)!.top;
    expect(before).toEqual([after[2], after[3], after[0], after[1]]);
    // a sala do exemplo fica no alto: há uma subida e nenhuma descida antes dela
    expect(a.room.z).toBe(135);
    expect(a.decks.some((d) => d.id === "deck-room")).toBe(true);
  });
});
