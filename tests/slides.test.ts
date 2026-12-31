import { describe, expect, it } from "vitest";
import { createEditor, $getRoot } from "lexical";
import { $slideModelNodes, sheetNodes } from "@/features/ensino/lib/build-lesson";
import { MOMENTS, READY_LESSONS } from "@/features/ensino/lib/moments";
import { parseSheet, sheetJson } from "@/features/ensino/lib/sheet";
import { SLIDE_MODELS } from "@/features/ensino/lib/slide-models";
import { back, clampPos, DEFAULT_LOOK, detectLayout, forward, layoutOf, readLook, slideKey, slidesOf, type Pos } from "@/features/ensino/lib/slides";
import { buildBlockCommands } from "@/features/stagebook/editor/block-catalog";
import { EDITOR_NODES } from "@/features/stagebook/editor/editor-nodes";
import { documentToFragment } from "@/features/stagebook/editor/export-document";

const viaEditor = (sheet: string) => {
  const editor = createEditor({ nodes: EDITOR_NODES, onError: (e) => { throw e; } });
  editor.update(() => void $getRoot().append(...sheetNodes(sheet)), { discrete: true });
  return documentToFragment(editor.getEditorState().toJSON());
};
const viaPreview = (sheet: string) => documentToFragment({ root: { type: "root", children: sheetJson(parseSheet(sheet)) } });
const slides = (title: string, sheet: string) => slidesOf(title, sheetJson(parseSheet(sheet)));

describe("texto do slide", () => {
  it("a prévia é igual ao que a página guarda, em tudo o que vem pronto", () => {
    const all = [...SLIDE_MODELS.map((m) => m.sheet), ...MOMENTS.map((m) => m.sheet), ...READY_LESSONS.flatMap((l) => l.moments.map((m) => m.sheet))];
    for (const sheet of all) expect(viaPreview(sheet), sheet).toBe(viaEditor(sheet));
  });
  it("cada marca vira o seu bloco", () => {
    expect(parseSheet("a\n- b\n- c\n* d\n1. e\n2) f\na) g\n> h\n! i\n= j")).toEqual([
      { type: "text", text: "a" },
      { type: "list", kind: "check", items: ["b", "c"] },
      { type: "list", kind: "bullet", items: ["d"] },
      { type: "list", kind: "number", items: ["e", "f"] },
      { type: "list", kind: "letter", items: ["g"] },
      { type: "quote", text: "h" },
      { type: "note", text: "i" },
      { type: "answer", text: "j" },
    ]);
  });
  it("cortes, colunas, tabela e código aguentam descuido", () => {
    expect(parseSheet("---\na\n---\n\n---\n").map((b) => b.type)).toEqual(["text"]);
    expect(parseSheet(":: Só uma\nx").map((b) => b.type)).toEqual(["heading", "text"]);
    expect(parseSheet(":: A\nx\n:: B\n- y\n::\nfora").map((b) => b.type)).toEqual(["columns", "text"]);
    expect(parseSheet("| a | b |\n| 1 |")).toEqual([{ type: "table", rows: [["a", "b"], ["1", ""]] }]);
    // Código sem fechar, com recuo e com marcas dentro.
    expect(parseSheet("```\nse x:\n    - não é item\n---")).toEqual([{ type: "code", text: "se x:\n    - não é item\n---" }]);
    expect(parseSheet("-5 graus\n3,5 cm\n1.5 volta").every((b) => b.type === "text")).toBe(true);
  });
  it("texto do professor sai escapado", () => {
    expect(viaPreview("<img src=x onerror=alert(1)>\n:: <b>\nx\n:: y\nz")).not.toMatch(/<img|<b>/);
  });
});

describe("desenho", () => {
  it("cada modelo já nasce com o desenho que promete", () => {
    for (const m of SLIDE_MODELS) expect(slides(m.heading, m.sheet).map((s) => s.auto), m.id).toEqual([m.layout]);
    expect(new Set(SLIDE_MODELS.map((m) => m.id)).size).toBe(SLIDE_MODELS.length);
  });
  it("sai do conteúdo e respeita o que cabe", () => {
    const auto = (title: string, sheet: string) => slides(title, sheet)[0].auto;
    expect(auto("Para começar", "")).toBe("titulo");
    expect(auto("Quem sabe?", "")).toBe("pergunta");
    expect(auto("Quem sabe?", "Pense um pouco.")).toBe("pergunta");
    expect(auto("x", "Muito texto. ".repeat(30))).toBe("texto");
    const image = { type: "stagebook-image", src: "https://x.com/a.png" };
    expect(detectLayout("x", [image, { type: "paragraph", children: [{ type: "text", text: "oi" }] }]).auto).toBe("foto");
    expect(detectLayout("x", [image, image]).auto).toBe("texto");
  });
  it("quiz não vira passo a passo: a resposta cita a letra", () => {
    expect(slides("x", "a) um\nb) dois\n= Letra B")[0].options).not.toContain("passos");
  });
  it("a parte sem divisor é um slide; com divisor, vários, sem vazios", () => {
    expect(slides("x", "a\nb")).toHaveLength(1);
    expect(slides("x", "- a\n- b\n---\n1. c").map((s) => s.items)).toEqual([2, 1]);
    expect(slidesOf("x", [{ type: "divider" }, { type: "paragraph", children: [] }, { type: "divider" }])).toHaveLength(1);
  });
  it("a escolha só vale se combina com o slide", () => {
    const [s] = slides("Parte", "- a\n- b");
    const look = (l: string) => readLook({ layouts: { [slideKey("Parte", 0)]: l } });
    expect(layoutOf(look("texto"), "Parte", 0, s)).toBe("texto");
    expect(layoutOf(look("foto"), "Parte", 0, s)).toBe("lista");
    expect(layoutOf(look("texto"), "Outra", 0, s)).toBe("lista");
  });
  it("visual guardado com lixo volta ao padrão", () => {
    for (const bad of [null, 1, "x", [], { theme: "__proto__", layouts: [1], big: "sim", cover: null }]) expect(readLook(bad)).toEqual(DEFAULT_LOOK);
    expect(Object.keys(readLook({ layouts: Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`${i}`, "texto"])) }).layouts)).toHaveLength(120);
  });
});

describe("andar na aula", () => {
  const deck = [[0, 2], [0], [3]];
  const walk = (from: Pos, step: typeof forward, reveal: boolean) => {
    const out: string[] = [];
    for (let p: Pos | null = from; p; p = step(p, deck, reveal)) out.push(`${p.step}.${p.page}.${p.beat}`);
    return out;
  };
  const start = { step: 0, page: 0, beat: 0 };
  it("vai do primeiro ao último e volta pelo mesmo caminho", () => {
    expect(walk(start, forward, false)).toEqual(["0.0.0", "0.1.0", "1.0.0", "2.0.0"]);
    const going = walk(start, forward, true);
    expect(going).toEqual(["0.0.0", "0.1.0", "0.1.1", "0.1.2", "1.0.0", "2.0.0", "2.0.1", "2.0.2", "2.0.3"]);
    expect(walk({ step: 2, page: 0, beat: 3 }, back, true)).toEqual([...going].reverse());
  });
  it("posição que não existe mais encaixa na aula", () => {
    expect(clampPos({ step: 9, page: 9, beat: 9 }, deck, true)).toEqual({ step: 2, page: 0, beat: 3 });
    expect(clampPos({ step: 0, page: 1, beat: 2 }, deck, false)).toEqual({ step: 0, page: 1, beat: 0 });
  });
});

it("todos os modelos estão no menu / e criam título e conteúdo", () => {
  const editor = createEditor({ nodes: EDITOR_NODES, onError: (e) => { throw e; } });
  const ids = buildBlockCommands(editor).map((c) => c.id);
  for (const m of SLIDE_MODELS) {
    expect(ids).toContain(`slide-${m.id}`);
    editor.update(() => expect($slideModelNodes(m).length).toBeGreaterThan(1), { discrete: true });
  }
  expect(new Set(ids).size).toBe(ids.length);
});
