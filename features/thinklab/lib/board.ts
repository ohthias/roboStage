import type { Align, Board, ChartSpec, Fill, Item, LineEnd, OutlineMode, OutlineSource, ShapeItem, ShapeKind, Side, TextItem, Look } from "@/features/thinklab/types";
import { artPiece, artValues } from "./art";
import { CHART_KINDS, MAX_ROWS, MAX_SERIES } from "./chart-core";
import { textBox } from "./geometry";
import { iconEntry } from "./icons";
import { itemsFromElements, lookFromElements } from "./legacy";
import { isSafeImage, shapeLines, textLines } from "./render";
import { LINE_HEIGHT, measure } from "./text";
import { isTone } from "./tones";

/**
 * Porta de entrada do quadro. O JSON do banco (e o que o navegador manda salvar)
 * não é confiável: tudo passa por `cleanItem`, que só devolve campos conhecidos.
 */
export const MAX_ITEMS = 2000;
/** O corpo de uma Server Action vai até 1 MB; sobra folga para o resto. */
export const MAX_BOARD_BYTES = 900_000;

export const emptyBoard = (): Board => ({ version: 2, look: "stage", items: [] });

let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++ % 1296).toString(36).padStart(2, "0")}${Math.random().toString(36).slice(2, 6)}`;

const SHAPES: ShapeKind[] = ["card", "rect", "pill", "diamond", "ellipse", "input", "data", "doc", "note", "cloud", "hexagon", "triangle", "ticket", "folder", "bubble", "chevron", "arrow", "burst", "octagon", "delay", "gear", "brick", "flag", "frame"];
/** O que inclina. Forma e gráfico ficam retos: seta e texto dependem dos lados deles. */
export const TURNS = new Set<string>(["text", "art", "icon", "emoji", "image"]);
/** Graus inteiros entre -179 e 180. */
export const turnTo = (d: number) => ((((Math.round(d) + 179) % 360) + 360) % 360) - 179;

const OUTLINES: OutlineMode[] = ["flow", "map", "timeline", "tree", "cycle", "columns", "stairs", "fish"];
const LOOKS: Look[] = ["stage", "clean", "hand"];
const FILLS: Fill[] = ["soft", "solid", "paper", "none"];
const ALIGNS: Align[] = ["left", "center", "right"];
const SIDES: Side[] = ["top", "right", "bottom", "left"];

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min = -1e6, max = 1e6) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const one = <T extends string>(v: unknown, list: readonly T[], fallback: T) => (list.includes(v as T) ? (v as T) : fallback);
const flag = (v: unknown) => (v === true ? true : undefined);
const tone = (v: unknown) => (isTone(v) ? v : "ink");
/** Nome de propriedade de objeto ("constructor") não serve: os textos dos diagramas são guardados por id de grupo. */
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) && !(v in Object.prototype) ? v : undefined);

function cleanEnd(v: unknown): LineEnd {
  const e = isObject(v) ? v : {};
  return { x: num(e.x, 0), y: num(e.y, 0), ...(id(e.item) ? { item: id(e.item) } : {}), ...(SIDES.includes(e.side as Side) ? { side: e.side as Side } : {}) };
}

export function cleanChart(v: unknown): ChartSpec {
  const c = isObject(v) ? v : {};
  const labels = (Array.isArray(c.labels) ? c.labels : []).slice(0, MAX_ROWS).map((l) => str(typeof l === "number" ? String(l) : l, 80));
  const series = (Array.isArray(c.series) ? c.series : [])
    .filter(isObject)
    .slice(0, MAX_SERIES)
    .map((s) => {
      const values = Array.isArray(s.values) ? s.values : [];
      return { name: str(s.name, 80), values: labels.map((_, i) => (typeof values[i] === "number" && Number.isFinite(values[i]) ? (values[i] as number) : null)), ...(isTone(s.tone) ? { tone: s.tone } : {}) };
    });
  const src = isObject(c.source) ? c.source : null;
  return {
    kind: one(c.kind, CHART_KINDS.map((k) => k.id), "bar"),
    title: str(c.title, 140),
    unit: str(c.unit, 16) || undefined,
    labels,
    series: series.length ? series : [{ name: "Série 1", values: labels.map(() => null) }],
    values: flag(c.values),
    goal: typeof c.goal === "number" && Number.isFinite(c.goal) ? c.goal : undefined,
    goalLabel: str(c.goalLabel, 40) || undefined,
    ...(src && src.kind === "test" && id(src.id)
      ? {
          source: {
            kind: "test" as const,
            id: id(src.id)!,
            title: str(src.title, 200),
            fields: (Array.isArray(src.fields) ? src.fields : []).slice(0, MAX_SERIES).map((f) => str(f, 120)),
            ...(typeof src.last === "number" ? { last: num(src.last, 12, 1, MAX_ROWS) } : {}),
            at: str(src.at, 40),
          },
        }
      : {}),
  };
}

export function cleanItem(v: unknown): Item | null {
  if (!isObject(v)) return null;
  const itemId = id(v.id);
  if (!itemId) return null;
  const base = {
    id: itemId,
    x: num(v.x, 0),
    y: num(v.y, 0),
    w: num(v.w, 0, 0, 20000),
    h: num(v.h, 0, 0, 20000),
    ...(id(v.group) ? { group: id(v.group) } : {}),
    ...(typeof v.opacity === "number" && v.opacity < 1 ? { opacity: num(v.opacity, 1, 0.05, 1) } : {}),
    ...(typeof v.rot === "number" && TURNS.has(v.type as string) && Math.round(v.rot) % 360 ? { rot: turnTo(num(v.rot, 0, -3600, 3600)) } : {}),
  };
  switch (v.type) {
    case "shape":
      return {
        ...base,
        type: "shape",
        shape: one(v.shape, SHAPES, "card"),
        text: str(v.text, 4000),
        tone: tone(v.tone),
        fill: one(v.fill, FILLS, "soft"),
        size: num(v.size, 15, 8, 160),
        align: one(v.align, ALIGNS, "center"),
        bold: flag(v.bold),
        dash: flag(v.dash),
        stamp: flag(v.stamp),
      };
    case "text":
      return { ...base, type: "text", text: str(v.text, 8000), tone: tone(v.tone), size: num(v.size, 18, 8, 240), align: one(v.align, ALIGNS, "left"), bold: flag(v.bold), wrap: flag(v.wrap), mark: flag(v.mark) };
    case "line":
      return {
        ...base,
        type: "line",
        a: cleanEnd(v.a),
        b: cleanEnd(v.b),
        route: one(v.route, ["elbow", "straight", "curve"], "elbow"),
        headA: flag(v.headA),
        headB: flag(v.headB),
        dash: flag(v.dash),
        tone: tone(v.tone),
        weight: num(v.weight, 1.75, 0.5, 16),
        label: str(v.label, 200) || undefined,
        ...(typeof v.bend === "number" && Number.isFinite(v.bend) ? { bend: num(v.bend, 0) } : {}),
      };
    case "draw": {
      const points = (Array.isArray(v.points) ? v.points : [])
        .slice(0, 3000)
        .flatMap((p) => (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [[Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4] as [number, number]] : []));
      if (points.length < 2) return null;
      return { ...base, type: "draw", points, closed: flag(v.closed), head: flag(v.head), dash: flag(v.dash), fill: one(v.fill, FILLS, "none"), tone: tone(v.tone), weight: num(v.weight, 2.5, 0.5, 40), ...(v.pen === "marker" || v.pen === "brush" ? { pen: v.pen } : {}) };
    }
    case "chart":
      return { ...base, type: "chart", chart: cleanChart(v.chart) };
    case "art": {
      const piece = artPiece(v.art);
      if (!piece) return null;
      return { ...base, type: "art", art: piece.id, tone: tone(v.tone), tone2: tone(v.tone2), flip: flag(v.flip), cut: flag(v.cut), ...(piece.options ? { options: artValues(piece, v.options) } : {}) };
    }
    case "icon":
      return iconEntry(v.icon) ? { ...base, type: "icon", icon: v.icon as string, tone: tone(v.tone) } : null;
    case "emoji":
      return { ...base, type: "emoji", emoji: str(v.emoji, 16) };
    case "image":
      return isSafeImage(v.src) ? { ...base, type: "image", src: v.src, alt: str(v.alt, 300), round: flag(v.round) } : null;
    case "resource": {
      const ref = isObject(v.ref) ? v.ref : {};
      if (!id(ref.kind) || !id(ref.id)) return null;
      return {
        ...base,
        type: "resource",
        ref: { kind: id(ref.kind)!, id: id(ref.id)! },
        title: str(v.title, 300),
        label: str(v.label, 60),
        status: str(v.status, 80) || undefined,
        ...(typeof v.total === "number" ? { total: num(v.total, 0, 0, 1e5), done: num(v.done, 0, 0, 1e5) } : {}),
      };
    }
    default:
      return null;
  }
}

/** Prende as pontas só ao que existe e tira ids repetidos. */
function tidy(items: Item[]): Item[] {
  const ids = new Set<string>();
  const unique = items.filter((i) => !ids.has(i.id) && ids.add(i.id));
  const kinds = new Map(unique.map((i) => [i.id, i.type]));
  const loose = (e: LineEnd): LineEnd => (e.item && (!kinds.has(e.item) || kinds.get(e.item) === "line") ? { x: e.x, y: e.y } : e);
  return unique.map((i) => (i.type === "line" ? { ...i, a: loose(i.a), b: loose(i.b) } : i));
}

/** Qualquer `config` salvo → quadro atual. Nunca lança. */
export function readBoard(config: unknown): Board {
  if (!isObject(config)) return emptyBoard();
  if (config.version !== 2) {
    const elements = Array.isArray(config.elements) ? config.elements : [];
    return { version: 2, look: lookFromElements(elements), items: tidy(itemsFromElements(elements).flatMap((i) => cleanItem(i) ?? [])) };
  }
  const items = tidy((Array.isArray(config.items) ? config.items : []).slice(0, MAX_ITEMS).flatMap((i) => cleanItem(i) ?? []));
  const groups = new Set(items.map((i) => i.group));
  const outlines = Object.fromEntries(
    Object.entries(isObject(config.outlines) ? config.outlines : {})
      .filter(([k, o]) => groups.has(k) && isObject(o))
      .map(([k, o]) => [k, { mode: one((o as Raw).mode, OUTLINES, "flow"), text: str((o as Raw).text, 8000) } satisfies OutlineSource]),
  );
  return { version: 2, look: one(config.look, LOOKS, "clean"), items, ...(Object.keys(outlines).length ? { outlines } : {}) };
}

/** Quadro só para olhar: imagem pesada vira o lugar dela. */
export function previewBoard(config: unknown): { look: Look; items: Item[] } {
  const b = readBoard(config);
  return { look: b.look, items: b.items.map((i) => (i.type === "image" && i.src.length > 60_000 ? { ...i, src: "" } : i)) };
}

/** Itens que a pessoa mandou salvar, antes da limpeza. */
export const itemCount = (config: unknown) => (isObject(config) && Array.isArray(config.items) ? config.items.length : 0);

/** Todo o texto do quadro, para a busca do Engrena. */
export function boardText(board: Pick<Board, "items">, max = 6000): string {
  const parts = board.items.flatMap((i) => {
    if (i.type === "shape" || i.type === "text") return [i.text];
    if (i.type === "line") return [i.label ?? ""];
    if (i.type === "chart") return [i.chart.title, ...i.chart.series.map((s) => s.name)];
    if (i.type === "resource") return [i.title];
    return [];
  });
  return parts.map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean).join(" ").slice(0, max);
}

/* ------------------------------------------------------------ tamanhos */

/** Cresce para caber o texto; nunca encolhe o que a pessoa escolheu. */
export function growToText(item: ShapeItem, look: Look): ShapeItem {
  if (!item.text || item.shape === "frame") return item;
  let next = item;
  for (let i = 0; i < 24; i++) {
    const need = shapeLines(next, look).length * next.size * LINE_HEIGHT;
    const box = textBox(next.shape, next);
    if (need <= box.h + 1) return next;
    next = { ...next, h: Math.ceil(next.h + Math.max(6, need - box.h)) };
  }
  return next;
}

export function sizeText(item: TextItem, look: Look): TextItem {
  const lines = textLines(item, look);
  const w = item.wrap ? item.w : Math.ceil(Math.max(12, ...lines.map((l) => measure(l, { size: item.size, bold: item.bold, look }))) + 2);
  return { ...item, w, h: Math.ceil(lines.length * item.size * LINE_HEIGHT) };
}
