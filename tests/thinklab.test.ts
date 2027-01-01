import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { boardCards, boardColumns, boards, documents, engrenaLinks, testExecutions, tests, thinklab } from "@/db/schema";
import { searchResources } from "@/features/engrena/shared/lib/resources.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { getEmbedThinkLab } from "@/features/stagebook/documents/actions/embeds";
import { documentToHtml } from "@/features/stagebook/editor/export-document";
import { createBoardFromTest, createPageWithBoard, createTaskFromBoard, getTestNumbers, listChartTests } from "@/features/thinklab/actions/integrations";
import { createBoard, createThinkLab, duplicateThinkLab, getThinkLabById, saveThinkLab, updateThinkLabDetails } from "@/features/thinklab/actions/thinklab";
import { ART, pieceTones } from "@/features/thinklab/lib/art";
import { boardText, cleanItem, previewBoard, readBoard } from "@/features/thinklab/lib/board";
import { CHART_KINDS, EMPTY_CHART, parseNumber, parseTable, ticks } from "@/features/thinklab/lib/chart-core";
import { cloneItems, distributeItems, finder, frameAround, matchSize, moveItems, nextItem, removeItems, scaleItems, snap, togglePick, withLinks } from "@/features/thinklab/lib/edit";
import { boardBounds, hits, itemBounds, lineGeometry, overlaps } from "@/features/thinklab/lib/geometry";
import { strokeItem, tidyStroke, type Pen } from "@/features/thinklab/lib/draw";
import { leagueKeys } from "@/features/thinklab/lib/leagues";
import { arrange } from "@/features/thinklab/lib/layout";
import { OUTLINE_EXAMPLES, line, outlineItems, parseOutline, readFlow } from "@/features/thinklab/lib/outline";
import { boardSvg } from "@/features/thinklab/lib/render";
import { TEMPLATES, templatesFor } from "@/features/thinklab/lib/templates";
import { measure, wrapText } from "@/features/thinklab/lib/text";
import { NAMED_TONES, PAPER, contrast, toneColors } from "@/features/thinklab/lib/tones";
import type { Board, Item, LineItem, OutlineMode, ShapeItem } from "@/features/thinklab/types";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const box = (id: string, x: number, y: number, over: Partial<ShapeItem> = {}): ShapeItem => ({ id, type: "shape", shape: "card", x, y, w: 100, h: 50, text: id, tone: "ink", fill: "paper", size: 14, align: "center", ...over });
const boardOf = (...items: Item[]): Board => ({ version: 2, look: "clean", items });

describe("quadro salvo", () => {
  it("todos os modelos sobrevivem à limpeza sem perder nada", () => {
    for (const t of TEMPLATES) {
      const items = t.build().items;
      const read = readBoard(JSON.parse(JSON.stringify({ version: 2, look: "stage", items })));
      expect(read.items, t.name).toHaveLength(items.length);
      expect(boardSvg(read).svg, t.name).toBe(boardSvg({ look: "stage", items }).svg);
    }
  });

  it("converte quadros antigos: formas, setas ligadas, textos e ordem", () => {
    const old = JSON.parse(readFileSync("tests/fixtures/thinklab-antigo.json", "utf8")) as { name: string; elements: { id: string; type: string; startBindingId?: string }[] }[];
    for (const { name, elements } of old) {
      const board = readBoard({ elements });
      expect(board.items.length, name).toBeGreaterThanOrEqual(elements.length);
      const bound = elements.filter((e) => e.startBindingId).length;
      expect(board.items.filter((i) => i.type === "line" && i.a.item).length, name).toBe(bound);
      expect(boardSvg(board).svg).toContain("<text");
    }
  });

  it("descarta o que não conhece e não deixa passar HTML nem endereço de fora", () => {
    expect(readBoard(null).items).toEqual([]);
    expect(readBoard({ version: 2, items: "x" }).items).toEqual([]);
    expect(cleanItem({ id: "a", type: "iframe" })).toBeNull();
    expect(cleanItem({ id: "a", type: "image", src: "javascript:alert(1)" })).toBeNull();
    expect(cleanItem({ id: "a", type: "image", src: "https://espiao.example/x.png" })).toBeNull();
    expect(cleanItem({ id: "a", type: "image", src: 'data:image/svg+xml;base64,PHN2Zz4=' })).toBeNull();
    expect(cleanItem({ id: '"><script>', type: "text", text: "x" })).toBeNull();

    const evil = '</text><script>alert(1)</script><g onload="x">';
    const { svg } = boardSvg(
      readBoard({
        version: 2,
        items: [
          { ...box("a", 0, 0), text: evil, tone: 'red" onload="x' },
          { ...box("b", 0, 90), type: "text", text: evil },
          { id: "c", type: "line", a: { x: 0, y: 0, item: "a" }, b: { x: 9, y: 9 }, label: evil },
          { id: "d", type: "chart", x: 0, y: 200, w: 400, h: 300, chart: { ...EMPTY_CHART, title: evil, unit: evil, labels: [evil], series: [{ name: evil, values: [1] }, { name: evil, values: [2] }] } },
          { id: "e", type: "resource", x: 0, y: 600, w: 200, h: 100, ref: { kind: "card", id: "x" }, title: evil, label: evil, status: evil },
          { id: "f", type: "emoji", x: 0, y: 0, w: 20, h: 20, emoji: "<script>" },
          { id: "g", type: "art", art: "cronometro", x: 0, y: 0, w: 90, h: 90, tone: "red", tone2: "blue", options: { tempo: "<b>1" } },
        ],
      }),
      { title: evil },
    );
    expect(svg).not.toMatch(/<script|<b>|<g onload|" onload/i);
  });

  it("ponta presa a item que não existe vira ponto solto", () => {
    const b = readBoard(boardOf(box("a", 0, 0), line("a", "sumiu", { id: "l", b: { x: 5, y: 6, item: "sumiu" } })));
    expect((b.items[1] as LineItem).b).toEqual({ x: 5, y: 6 });
  });

  it("a prévia não carrega imagem pesada, e a busca recebe o texto", () => {
    const src = `data:image/png;base64,${"A".repeat(80_000)}`;
    const b = boardOf({ id: "i", type: "image", x: 0, y: 0, w: 9, h: 9, src, alt: "" }, box("Trocar  a\ngarra", 0, 0, { id: "s" }));
    expect((previewBoard(b).items[0] as { src: string }).src).toBe("");
    expect(boardText(readBoard(b))).toBe("Trocar a garra");
  });
});

describe("segurança do quadro", () => {
  it("imagem só vem de /images/ ou embutida: endereço interno seria chamado com a sessão de quem abre", () => {
    const src = (v: string) => cleanItem({ id: "a", type: "image", src: v });
    for (const bad of ["/api/arquivos/segredo", "/dashboard/settings", "/images/../api/usage", "/images/%2e%2e/api/x", "//espiao.example/x.png", "/images/a.png?x=1", "blob:x"]) expect(src(bad), bad).toBeNull();
    expect(src("/images/missions/bioglow/M01.webp")).not.toBeNull();
  });

  it("id com nome de propriedade de objeto não entra", () => {
    for (const id of ["constructor", "__proto__", "toString"]) {
      expect(cleanItem({ ...box("a", 0, 0), id })).toBeNull();
      expect(cleanItem({ ...box("a", 0, 0), group: id })).not.toHaveProperty("group");
    }
  });

  it("todo texto sai escapado, com título e descrição no arquivo", () => {
    const evil = `</text><script>alert(1)</script>"'`;
    const items: Item[] = [box("a", 0, 0, { text: evil }), box("m", 0, 0, { shape: "frame", text: evil }), { ...line("a", "m"), label: evil }, { id: "t", type: "text", x: 0, y: 0, w: 9, h: 9, text: evil, tone: "ink", size: 14, align: "left", mark: true }, { id: "e", type: "emoji", x: 0, y: 0, w: 9, h: 9, emoji: "<b>" }, ...["st-carimbo", "frc-robo"].map((art): Item => ({ id: art, type: "art", art, x: 0, y: 0, w: 90, h: 90, tone: "red", tone2: "blue", cut: true, options: { texto: "<i>", numero: "<i>" } }))];
    for (const look of ["stage", "clean", "hand"] as const) {
      const { svg } = boardSvg({ look, items }, { title: evil, desc: evil });
      expect(svg).not.toMatch(/<script|<i>|<b>/i);
      expect(svg).toContain('role="img"');
    }
  });

  it("cor que não é cor vira tinta, e a cor da equipe continua valendo", () => {
    for (const theme of ["light", "dark"] as const) {
      for (const bad of ['red" onload="x', '#7a3fa0"><script>', "", "constructor"]) expect(toneColors(bad as never, theme), bad).toEqual(toneColors("ink", theme));
      expect(toneColors("#7A3FA0", theme).solid).toBe("#7a3fa0");
    }
  });

  it("cópias do mesmo quadro na página não dividem o recorte da imagem", () => {
    const clip = (x: number) => /clipPath id="([^"]+)"/.exec(boardSvg(boardOf({ id: "i", type: "image", x, y: 0, w: 9, h: 9, src: "/images/a.png", alt: "", round: true })).svg)![1];
    expect(clip(0)).not.toBe(clip(50));
  });

  it("traço enorme é simplificado, e o fim dele não some", () => {
    const pts = Array.from({ length: 9000 }, (_, i) => ({ x: i, y: Math.sin(i / 40) * 50 }));
    const item = cleanItem(strokeItem(pts, { kind: "pen", tone: "ink", weight: 2, tidy: false })) as Extract<Item, { type: "draw" }>;
    expect(item.points.length).toBeLessThan(1600);
    expect(item.points.at(-1)![0]).toBe(1);
  });
});

describe("desenho", () => {
  it("toda peça e todo gráfico desenham sem NaN, nos dois temas e nos três traços", () => {
    const items: Item[] = [
      ...ART.map((a, i): Item => ({ id: a.id, type: "art", art: a.id, x: i * 100, y: 0, w: 90, h: 90, tone: "red", tone2: "#123456" })),
      ...CHART_KINDS.flatMap((k, i): Item[] => [
        { id: `c${k.id}`, type: "chart", x: i * 500, y: 200, w: 480, h: 300, chart: { ...EMPTY_CHART, kind: k.id, goal: 200 } },
        { id: `v${k.id}`, type: "chart", x: i * 500, y: 600, w: 200, h: 200, chart: { kind: k.id, title: "", labels: [], series: [{ name: "", values: [] }] } },
        { id: `n${k.id}`, type: "chart", x: i * 500, y: 900, w: 480, h: 300, chart: { kind: k.id, title: "x", labels: ["a", "b", "c"], series: [{ name: "s", values: [-5, null, 3] }] } },
      ]),
    ];
    for (const theme of ["light", "dark"] as const) for (const look of ["stage", "clean", "hand"] as const) for (const cut of [undefined, true]) expect(boardSvg({ look, items: items.map((i) => (i.type === "art" ? { ...i, cut } : i)) }, { theme }).svg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("texto das cores tem contraste de leitura nos dois temas", () => {
    for (const theme of ["light", "dark"] as const)
      for (const t of NAMED_TONES) {
        const c = toneColors(t.id, theme);
        expect(contrast(c.solid, c.onSolid), `${t.id} cheio ${theme}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.soft, PAPER[theme].ink), `${t.id} claro ${theme}`).toBeGreaterThanOrEqual(7);
        expect(contrast(c.line, PAPER[theme].paper), `${t.id} contorno ${theme}`).toBeGreaterThanOrEqual(3);
      }
  });

  it("quebra palavras longas sem passar da largura", () => {
    const style = { size: 14, look: "clean" as const };
    const lines = wrapText("Otorrinolaringologista de robôs", 60, style);
    expect(Math.max(...lines.map((l) => measure(l, style)))).toBeLessThanOrEqual(60);
    expect(lines.join("").replace(/ /g, "")).toBe("Otorrinolaringologistaderobôs");
  });
});

describe("escrever vira diagrama", () => {
  it("pergunta abre caminhos, os rótulos vão nas setas e os caminhos se juntam", () => {
    const f = readFlow(parseOutline(OUTLINE_EXAMPLES.flow));
    const name = (id: string) => f.nodes.find((n) => n.id === id)!.text;
    const edges = f.edges.map((e) => `${name(e.from)} -${e.label ?? ""}> ${name(e.to)}`);
    expect(edges).toContain("Os dois veem branco? -sim> Seguir em frente");
    expect(edges).toContain("Os dois veem branco? -não> Corrigir a direção");
    expect(edges).toContain("Seguir em frente -> Chegou na base?");
    expect(edges).toContain("Corrigir a direção -> Chegou na base?");
    // Só o "não" foi escrito: o "sim" segue em frente sozinho.
    expect(edges).toContain("Chegou na base? -não> Ler os sensores de cor");
    expect(edges).toContain("Chegou na base? -sim> Fim");
    expect(f.nodes[0].kind).toBe("edge");
  });

  it("nada fica em cima de nada, mesmo com atalhos longos e voltas", () => {
    const text = `Início\nA?\n  sim: B\n    C\n    D?\n      sim: E\n      não: F\n  não: -> G\nH\nG\nI?\n  não: -> B\n  talvez: J\n  sim: K\nFim`;
    for (const mode of ["flow", "map", "timeline", "tree", "cycle", "stairs", "fish"] as const) {
      const items = outlineItems(text, mode).filter((i) => i.type !== "line");
      for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) expect(overlaps(a, b), `${mode}: ${JSON.stringify([a, b])}`).toBe(false);
    }
  });

  it("seta que pula etapas passa por fora das caixas do meio", () => {
    const items = outlineItems("A?\n  sim: B\n    C\n    D\n  não: -> Z\nZ", "flow");
    const find = finder(items);
    const skip = items.find((i): i is LineItem => i.type === "line" && i.label === "não")!;
    const g = lineGeometry(skip, find);
    for (const s of items) {
      if (s.type !== "shape" || s.id === skip.a.item || s.id === skip.b.item) continue;
      for (let i = 1; i < g.points.length; i++) {
        const [p, q] = [g.points[i - 1], g.points[i]];
        const seg = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(p.x - q.x) || 1, h: Math.abs(p.y - q.y) || 1 };
        expect(overlaps(seg, s), s.text).toBe(false);
      }
    }
  });

  it("aguenta texto estranho", () => {
    for (const t of ["", "   ", "?", "-> A", "a\n        b\n   c\n d", "A\n-> A", ":\n::", "sim: x"]) for (const m of Object.keys(OUTLINE_EXAMPLES) as OutlineMode[]) expect(() => outlineItems(t, m)).not.toThrow();
  });
});

describe("competições do perfil", () => {
  const of = (...names: string[]) => leagueKeys(names.map((name) => ({ code: "", name })));

  it("cada liga abre a coleção dela; OBR sem modalidade abre as duas", () => {
    expect(of("FIRST LEGO League Challenge")).toEqual(["fll"]);
    expect(of("FIRST Tech Challenge", "FIRST Robotics Competition", "World Robot Olympiad")).toEqual(["ftc", "frc", "wro"]);
    expect(of("OBR Prática Resgate")).toEqual(["obr-resgate"]);
    expect(of("OBR Robótica Artística")).toEqual(["obr-artistica"]);
    expect(of("Olimpíada Brasileira de Robótica").sort()).toEqual(["obr-artistica", "obr-resgate"]);
    expect(leagueKeys([{ code: "WRO", name: "x" }, { code: "FRC", name: "y" }, { code: "XYZ", name: "Copa da escola" }])).toEqual(["wro", "frc"]);
  });

  it("toda liga tem adesivos e um modelo, e quem não tem liga não vê modelo de liga", () => {
    for (const k of ["fll", "obr-resgate", "obr-artistica", "ftc", "wro", "frc"] as const) {
      expect(ART.filter((a) => a.pack === k).length, k).toBeGreaterThanOrEqual(8);
      expect(templatesFor([k]).filter((t) => t.pack).map((t) => t.pack), k).toEqual([k]);
    }
    expect(templatesFor([]).some((t) => t.pack)).toBe(false);
    expect(new Set(ART.map((a) => a.id)).size).toBe(ART.length);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it("adesivo guarda borda, inclinação e cores; forma não inclina", () => {
    const piece = ART.find((a) => a.id === "st-bit")!;
    const raw = { id: "a", type: "art", art: piece.id, x: 0, y: 0, w: 50, h: 50, ...pieceTones(piece), cut: true, rot: 375 };
    expect(cleanItem(raw)).toMatchObject({ cut: true, rot: 15, tone: "gray" });
    expect(cleanItem({ ...box("s", 0, 0), rot: 30 })).not.toHaveProperty("rot");
  });
});

describe("desenhar, escalar e agrupar", () => {
  const pen: Pen = { kind: "pen", tone: "red", weight: 2.5, tidy: true };
  const ring = (n: number, f: (a: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * Math.PI * 2)).map(([x, y]) => ({ x, y }));

  it("endireita o que parece forma e deixa rabisco em paz", () => {
    expect(tidyStroke(ring(40, (a) => [100 + 60 * Math.cos(a) + Math.sin(a * 9) * 2, 100 + 57 * Math.sin(a)]), pen)).toMatchObject({ type: "shape", shape: "ellipse", w: 118 });
    const square = [[0, 0], [50, 2], [100, 0], [102, 40], [99, 80], [50, 82], [1, 79], [2, 40], [1, 2]].map(([x, y]) => ({ x, y }));
    expect(tidyStroke(square, pen)).toMatchObject({ type: "shape", shape: "card" });
    expect(tidyStroke([0, 40, 80, 120, 160].map((x, i) => ({ x, y: 50 + (i % 2) * 3 })), pen)).toMatchObject({ type: "draw", h: 0, points: [[0, 0], [1, 0]] });
    expect(tidyStroke(Array.from({ length: 60 }, (_, i) => ({ x: i * 4, y: 60 * Math.sin(i / 3) })), pen)).toBeNull();
  });

  it("marca-texto e pincel passam pela limpeza e desenham", () => {
    for (const kind of ["marker", "brush"] as const) {
      const item = cleanItem(strokeItem([{ x: 0, y: 0 }, { x: 40, y: 10 }, { x: 80, y: 0 }], { ...pen, kind }));
      expect(item).toMatchObject({ pen: kind });
      expect(boardSvg({ look: "stage", items: [item!] }).svg).not.toMatch(/NaN|undefined/);
    }
  });

  it("escala lugar, letra e espessura juntos, e a volta desfaz", () => {
    const items: Item[] = [box("a", 0, 0, { size: 16 }), box("b", 200, 100, { size: 16 }), line("a", "b", { weight: 2 }), box("fora", 900, 0)];
    const ids = new Set(["a", "b"]);
    const big = scaleItems(items, ids, { x: 0, y: 0 }, 2, "stage");
    expect(big[1]).toMatchObject({ x: 400, y: 200, w: 200, h: 100, size: 32 });
    expect(big[2]).toMatchObject({ weight: 4 });
    expect(big[3]).toEqual(items[3]);
    expect(scaleItems(big, ids, { x: 0, y: 0 }, 0.5, "stage")).toEqual(items);
  });

  it("distribui com o mesmo espaço e iguala ao maior", () => {
    const items = [box("a", 0, 0), box("b", 110, 0), box("c", 400, 0, { w: 160, h: 90 })];
    const ids = new Set(["a", "b", "c"]);
    expect(distributeItems(items, ids, "x").map((i) => i.x)).toEqual([0, 200, 400]);
    expect(matchSize(items, ids, "stage").map((i) => [i.w, i.h])).toEqual([[160, 90], [160, 90], [160, 90]]);
  });

  it("moldura fica atrás, agrupa e só se pega pelo nome ou pela borda", () => {
    const made = frameAround([box("fora", 900, 0), box("a", 0, 0), box("b", 200, 100)], new Set(["a", "b"]), "Base")!;
    const frame = made.items.find((i) => i.id === made.id)!;
    expect(made.items.map((i) => i.id)).toEqual(["fora", made.id, "a", "b"]);
    expect(made.items.filter((i) => i.group === made.group)).toHaveLength(3);
    const at = (x: number, y: number) => hits(frame, { x: frame.x + x, y: frame.y + y }, 4, () => undefined);
    expect([at(20, 10), at(1, 90), at(frame.w / 2, frame.h / 2)]).toEqual([true, true, false]);
  });

  it("item inclinado ocupa a caixa que se vê", () => {
    const item = { ...cleanItem({ id: "t", type: "text", x: 0, y: 0, w: 100, h: 20, text: "oi", size: 14 })!, rot: 90 };
    const b = itemBounds(item, () => undefined);
    expect([b.x, b.y, b.w, b.h].map(Math.round)).toEqual([40, -40, 20, 100]);
    expect(hits(item, { x: 50, y: 55 }, 2, () => undefined)).toBe(true);
    expect(hits(item, { x: 5, y: 10 }, 2, () => undefined)).toBe(false);
    expect(boardBounds([item])).toEqual(b);
  });
});

describe("escolher para exportar", () => {
  it("o primeiro toque marca o grupo; os outros valem por item", () => {
    const items = [box("a", 0, 0, { group: "g" }), box("b", 200, 0, { group: "g" }), box("c", 400, 0)];
    const all = togglePick(items, [], "a");
    expect(all).toEqual(["a", "b"]);
    expect(togglePick(items, all, "b")).toEqual(["a"]);
    expect(togglePick(items, ["a"], "b")).toEqual(["a", "b"]);
    expect(togglePick(items, all, "c")).toEqual(["a", "b", "c"]);
  });

  it("a seta entra quando as duas pontas estão escolhidas", () => {
    const l = line("a", "b");
    const items = [box("a", 0, 0), box("b", 200, 0), l];
    expect(withLinks(items, ["a"]).has(l.id)).toBe(false);
    expect(withLinks(items, ["a", "b"]).has(l.id)).toBe(true);
  });
});

describe("edição", () => {
  it("arrumar é estável: a segunda vez não muda nada", () => {
    const items: Item[] = [box("a", 300, 10), box("b", 0, 400), box("c", 10, 90), line("a", "b", { id: "ab" }), line("a", "c", { id: "ac" }), line("b", "c", { id: "bc" })];
    const once = arrange(items, null, "down");
    expect(arrange(once, null, "down")).toEqual(once);
    expect(overlaps(once[0], once[1])).toBe(false);
  });

  it("próximo passo nasce ligado e desvia do que está no caminho", () => {
    const first = nextItem([box("a", 0, 0)], "a", "bottom")!;
    const second = nextItem(first.items, "a", "bottom")!;
    const shapes = second.items.filter((i) => i.type === "shape");
    expect(shapes).toHaveLength(3);
    expect(overlaps(shapes[1], shapes[2])).toBe(false);
    expect(second.items.filter((i) => i.type === "line" && i.a.item === "a")).toHaveLength(2);
  });

  it("copiar mantém as setas entre as cópias; apagar leva as setas junto", () => {
    const items: Item[] = [box("a", 0, 0), box("b", 0, 200), line("a", "b", { id: "l" })];
    const copy = cloneItems(items, 10, 10);
    const ids = copy.map((i) => i.id);
    expect(new Set([...ids, "a", "b", "l"]).size).toBe(6);
    expect((copy[2] as LineItem).a.item).toBe(ids[0]);
    expect(removeItems(items, new Set(["b"])).map((i) => i.id)).toEqual(["a"]);
  });

  it("mover leva o corredor da seta só quando as duas pontas andam", () => {
    const l = line("a", "b", { id: "l", a: { x: 0, y: 0, item: "a", side: "right" }, b: { x: 0, y: 0, item: "b", side: "top" }, bend: 400 });
    const items: Item[] = [box("a", 0, 0), box("b", 0, 200), l];
    expect((moveItems(items, new Set(["a", "b"]), 50, 7)[2] as LineItem).bend).toBe(450);
    expect((moveItems(items, new Set(["a"]), 50, 7)[2] as LineItem).bend).toBe(400);
  });

  it("encaixa nas bordas do vizinho", () => {
    expect(snap({ x: 3, y: 100, w: 50, h: 50 }, [{ x: 0, y: 0, w: 80, h: 30 }], 6)).toMatchObject({ dx: -3, dy: 0 });
  });
});

describe("números", () => {
  it("lê número do jeito brasileiro e do americano", () => {
    expect(["12,5", "1.234,5", "1,234.5", "R$ 1.234.567", "-3", "85%", "abc", ""].map(parseNumber)).toEqual([12.5, 1234.5, 1234.5, 1234567, -3, 85, null, null]);
  });

  it("tabela colada vira séries, com e sem cabeçalho; frase não vira", () => {
    expect(parseTable("Treino\tSaída A\tSaída B\nseg\t10\t12,5\nter\t\t14")).toEqual({ labels: ["seg", "ter"], series: [{ name: "Saída A", values: [10, null] }, { name: "Saída B", values: [12.5, 14] }] });
    expect(parseTable("a;1\nb;2")?.series[0]).toEqual({ name: "Série 1", values: [1, 2] });
    expect(parseTable("Olá, tudo bem?\nSim, e você?")).toBeNull();
  });

  it("eixo sempre inclui o zero e cobre os dados", () => {
    for (const [lo, hi] of [[0, 0], [0, 7], [-13, 42], [120, 310], [-5, -1], [0, 0.03]]) {
      const t = ticks(lo, hi);
      expect(t).toContain(0);
      expect(t[0]).toBeLessThanOrEqual(lo);
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(hi);
      expect(t.length).toBeLessThan(10);
    }
  });
});

describe("salvar e ligar ao Engrena", () => {
  const ANA = "tl_ana";
  const BIA = "tl_bia";
  const FORA = "tl_fora";
  let team = "";
  beforeAll(async () => {
    await applySchema();
    team = await createTeam("Equipe ThinkLab", [{ userId: ANA, role: "competidor" }, { userId: BIA, role: "competidor" }] as never);
    await createUser(FORA);
  });

  it("salva, guarda o formato antigo e avisa quando outra pessoa salvou antes", async () => {
    actAs(ANA, team);
    const [old] = await db.insert(thinklab).values({ userId: ANA, teamId: team, name: "Antigo", config: { elements: [{ id: "e1", type: "rectangle", x: 0, y: 0, width: 90, height: 40, text: "oi" }], theme: "light" } }).returning();
    const opened = (await getThinkLabById(old.id))!;
    const board = readBoard(opened.config);
    const first = await call(saveThinkLab(old.id, board, opened.updatedAt.toISOString()));
    expect(first).not.toHaveProperty("conflict");

    actAs(BIA, team);
    await call(saveThinkLab(old.id, boardOf(box("b", 0, 0)), first.updatedAt));
    actAs(ANA, team);
    expect(await call(saveThinkLab(old.id, board, first.updatedAt))).toMatchObject({ conflict: true });

    const [row] = await db.select().from(thinklab).where(eq(thinklab.id, old.id));
    const config = row.config as { legacy: { id: string }[]; items: Item[]; version: number };
    expect(config.version).toBe(2);
    expect(config.legacy[0].id).toBe("e1");
    expect(config.items[0].id).toBe("b");
  });

  it("renomear não vira conflito para quem está desenhando", async () => {
    actAs(ANA, team);
    const { id } = await call(createBoard({ template: "fluxo" }));
    const row = (await getThinkLabById(id))!;
    await call(updateThinkLabDetails(id, { name: "Outro nome" }));
    expect(await call(saveThinkLab(id, readBoard(row.config), row.updatedAt.toISOString()))).not.toHaveProperty("conflict");
  });

  it("quem é de fora não lê, não salva e não usa o quadro", async () => {
    actAs(ANA, team);
    const { id } = await call(createBoard({ template: "swot" }));
    actAs(FORA);
    expect(await getThinkLabById(id)).toBeUndefined();
    for (const r of [await saveThinkLab(id, boardOf(), new Date().toISOString()), await duplicateThinkLab(id), await createPageWithBoard(id), await updateThinkLabDetails(id, { name: "x" })]) expect(r.ok).toBe(false);
  });

  it("não grava sem saber qual versão a pessoa abriu, nem corta itens calado", async () => {
    const { id } = await call(createBoard({ template: "fluxo" }));
    const before = (await getThinkLabById(id))!;
    for (const base of [undefined, null, "", "ontem"]) expect(await saveThinkLab(id, boardOf(), base as unknown as string)).toMatchObject({ ok: false });
    const many = boardOf(...Array.from({ length: 2001 }, (_, i) => box(`b${i}`, i, 0)));
    expect(await saveThinkLab(id, many, before.updatedAt.toISOString())).toEqual({ ok: false, error: expect.stringContaining("2000 itens") });
    expect((await getThinkLabById(id))!.config).toEqual(before.config);
  });

  it("descrição vinda do navegador tem limite e tipo", async () => {
    expect((await createThinkLab("x", "a".repeat(5000))).description).toHaveLength(1000);
    expect((await createThinkLab("x", { a: 1 } as unknown as string)).description).toBeNull();
  });

  it("recusa quadro grande demais com uma frase que ajuda", async () => {
    actAs(ANA, team);
    const { id } = await call(createBoard());
    const big = boardOf({ id: "i", type: "image", x: 0, y: 0, w: 9, h: 9, src: `data:image/png;base64,${"A".repeat(950_000)}`, alt: "" });
    expect(await saveThinkLab(id, big, new Date().toISOString())).toEqual({ ok: false, error: expect.stringContaining("tamanho máximo") });
  });

  it("vira página com o desenho dentro, e a página exportada leva o desenho", async () => {
    actAs(ANA, team);
    const board = await createThinkLab("Garra nova", null, boardOf(box("Motor", 0, 0, { id: "m" })));
    const { href } = await call(createPageWithBoard(board.id));
    const [page] = await db.select().from(documents).where(eq(documents.id, href.split("/").pop()!));
    expect(page.title).toBe("Garra nova");
    const data = await getEmbedThinkLab(board.id);
    expect(data.board.items).toHaveLength(1);
    const html = documentToHtml(page.content, { title: page.title }, { drawings: { [board.id]: boardSvg(data.board).svg } });
    expect(html).toContain("<svg");
    expect(html).toContain("Motor");
    const links = await db.select().from(engrenaLinks).where(eq(engrenaLinks.targetId, board.id));
    expect(links.map((l) => l.sourceKind)).toContain("document");
  });

  it("vira tarefa na primeira coluna, ligada ao quadro", async () => {
    actAs(ANA, team);
    const [kanban] = await db.insert(boards).values({ teamId: team, name: "Robô", createdBy: ANA }).returning();
    await db.insert(boardColumns).values([{ boardId: kanban.id, name: "Fazendo", position: 2 }, { boardId: kanban.id, name: "A fazer", position: 1 }]);
    const { id } = await call(createBoard({ name: "Plano" }));
    await call(createTaskFromBoard(id, { kanbanId: kanban.id, title: "" }));
    const [card] = await db.select({ title: boardCards.title, column: boardColumns.name }).from(boardCards).innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId)).where(eq(boardCards.boardId, kanban.id));
    expect(card).toEqual({ title: "Plano", column: "A fazer" });
  });

  it("a busca do Engrena acha pelo que está escrito no desenho", async () => {
    actAs(ANA, team);
    await createThinkLab("Sem pista no nome", null, boardOf(box("Trocar o parachoque", 0, 0, { id: "p" })));
    const found = await searchResources(await resolveStagebookScope(), { q: "parachoque", kinds: ["thinklab"], perKind: 5 });
    expect(found.map((f) => f.title)).toEqual(["Sem pista no nome"]);
  });

  it("gráfico de um teste usa os números do LabTest, inclusive de colega da equipe", async () => {
    const [test] = await db
      .insert(tests)
      .values({ userId: BIA, teamId: team, name: "Giro de 90°", mode: "custom", config: { parametros: [{ nome: "erro", tipo: "number", unidade: "°" }] } } as never)
      .returning();
    for (const [n, erro] of [[1, 4], [2, 2.5]] as const) await db.insert(testExecutions).values({ testId: test.id, executionNumber: n, results: { erro } } as never);
    actAs(ANA, team);
    expect((await call(listChartTests())).map((t) => t.name)).toContain("Giro de 90°");
    const numbers = await call(getTestNumbers(test.id));
    expect(numbers.fields.map((f) => f.key)).toEqual(["erro"]);
    const { id } = await call(createBoardFromTest(test.id));
    const chart = readBoard((await getThinkLabById(id))!.config).items[0];
    expect(chart.type === "chart" && chart.chart).toMatchObject({ labels: ["#1", "#2"], series: [{ values: [4, 2.5] }], source: { id: test.id } });
    actAs(FORA);
    expect((await getTestNumbers(test.id)).ok).toBe(false);
  });
});
