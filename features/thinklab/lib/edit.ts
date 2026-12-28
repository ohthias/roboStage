import type { Board, Box, Item, LineEnd, Look, Point, ShapeItem, Side } from "@/features/thinklab/types";
import { growToText, newId, sizeText } from "./board";
import { FRAME_HEAD, boardBounds, itemBounds, lineGeometry, overlaps, unionBox } from "./geometry";
import { line } from "./outline";
import { shapeLines } from "./render";

/** Operações do editor, sem tela: recebem itens, devolvem itens. */

export const finder = (items: Item[]) => {
  const map = new Map(items.map((i) => [i.id, i]));
  return (id: string) => map.get(id);
};

/** Quem pertence ao mesmo grupo vem junto. */
export function withGroups(items: Item[], ids: Iterable<string>): string[] {
  const set = new Set(ids);
  const groups = new Set(items.filter((i) => set.has(i.id) && i.group).map((i) => i.group));
  return items.filter((i) => set.has(i.id) || (i.group && groups.has(i.group))).map((i) => i.id);
}

export function moveItems(items: Item[], ids: Set<string>, dx: number, dy: number): Item[] {
  if (!dx && !dy) return items;
  const find = finder(items);
  return items.map((i) => {
    if (i.type === "line") {
      const move = (e: LineEnd) => (ids.has(i.id) && !e.item ? { ...e, x: e.x + dx, y: e.y + dy } : e);
      // O corredor da linha acompanha quando as duas pontas andam juntas.
      const both = (i.a.item ? ids.has(i.a.item) : ids.has(i.id)) && (i.b.item ? ids.has(i.b.item) : ids.has(i.id));
      const next = { ...i, a: move(i.a), b: move(i.b) };
      if (both && i.bend !== undefined) next.bend = i.bend + (lineGeometry(i, find).bendAt?.axis === "x" ? dx : dy);
      return next;
    }
    return ids.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i;
  });
}

export function removeItems(items: Item[], ids: Set<string>): Item[] {
  const gone = items.filter((i) => ids.has(i.id));
  const find = finder(items);
  const freed = (l: Extract<Item, { type: "line" }>, k: "a" | "b"): LineEnd => {
    const e = l[k];
    if (!e.item || !ids.has(e.item)) return e;
    const b = itemBounds(find(e.item)!, find);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  };
  const dead = new Set(gone.map((g) => g.id));
  // Seta que ligava um item apagado vai junto: solta no quadro ela não diz nada.
  return items
    .filter((i) => !dead.has(i.id) && !(i.type === "line" && ((i.a.item && dead.has(i.a.item)) || (i.b.item && dead.has(i.b.item)))))
    .map((i) => (i.type === "line" ? { ...i, a: freed(i, "a"), b: freed(i, "b") } : i));
}

/** Cópia com ids novos; setas entre os copiados continuam ligadas. */
export function cloneItems(items: Item[], dx = 0, dy = 0): Item[] {
  const ids = new Map(items.map((i) => [i.id, newId()]));
  const groups = new Map<string, string>();
  const end = (e: LineEnd): LineEnd => (e.item && ids.has(e.item) ? { ...e, item: ids.get(e.item) } : { x: e.x, y: e.y });
  return moveItems(
    items.map((i) => {
      const next = { ...i, id: ids.get(i.id)! } as Item;
      if (i.group) next.group = groups.get(i.group) ?? groups.set(i.group, newId()).get(i.group)!;
      return next.type === "line" ? { ...next, a: end(next.a), b: end(next.b) } : next;
    }),
    new Set(ids.values()),
    dx,
    dy,
  );
}

/** Os escolhidos e as setas que ligam uns aos outros: é o que se copia e o que se exporta. */
export function withLinks(items: Item[], ids: Iterable<string>): Set<string> {
  const set = new Set(ids);
  for (const i of items) if (i.type === "line" && i.a.item && i.b.item && set.has(i.a.item) && set.has(i.b.item)) set.add(i.id);
  return set;
}

/** Escolher para exportar: o primeiro toque num grupo marca ele todo; depois, cada toque vale só para o item. */
export function togglePick(items: Item[], chosen: string[], id: string): string[] {
  const family = withGroups(items, [id]);
  if (!family.some((i) => chosen.includes(i))) return [...chosen, ...family];
  return chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id];
}

/** Para copiar um pedaço: pontas presas a quem ficou de fora viram pontos. */
export function pick(items: Item[], ids: Set<string>): Item[] {
  const find = finder(items);
  const loose = (e: LineEnd): LineEnd => {
    if (!e.item || ids.has(e.item)) return e;
    const b = itemBounds(find(e.item)!, find);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  };
  return items.filter((i) => ids.has(i.id)).map((i) => (i.type === "line" ? { ...i, a: loose(i.a), b: loose(i.b) } : i));
}

/** Põe itens novos no centro da tela ou, se lá estiver ocupado, no lugar livre mais perto. */
export function placeNew(existing: Item[], added: Item[], center: Point): Item[] {
  const b = boardBounds(added);
  if (!b) return added;
  let x = center.x - b.w / 2;
  let y = center.y - b.h / 2;
  const find = finder(existing);
  const boxes = existing.filter((i) => i.type !== "line").map((i) => itemBounds(i, find));
  const hit = (at: Box) => boxes.some((o) => overlaps({ x: at.x - 16, y: at.y - 16, w: at.w + 32, h: at.h + 32 }, o));
  if (hit({ x, y, w: b.w, h: b.h })) {
    const all = unionBox(boxes)!;
    let spot = { x: all.x + all.w + 60, y: Math.max(all.y, Math.min(y, all.y + all.h)) };
    search: for (let ring = 1; ring <= 14; ring++) {
      const r = ring * 64;
      for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]]) {
        if (hit({ x: x + dx, y: y + dy, w: b.w, h: b.h })) continue;
        spot = { x: x + dx, y: y + dy };
        break search;
      }
    }
    ({ x, y } = spot);
  }
  return moveItems(added, new Set(added.map((i) => i.id)), Math.round(x - b.x), Math.round(y - b.y));
}

const STEP: Record<Side, Point> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

/** "+" ao lado de um item: o próximo passo, já ligado, no primeiro lugar livre. */
export function nextItem(items: Item[], fromId: string, side: Side): { items: Item[]; id: string } | null {
  const from = items.find((i) => i.id === fromId);
  if (!from || from.type === "line") return null;
  const like = from.type === "shape" && !(from.shape === "diamond" || from.shape === "pill" || from.shape === "ellipse" || from.fill === "solid") ? from : null;
  const w = like?.w ?? 160;
  const h = like?.h ?? 56;
  const s = STEP[side];
  const gap = 64;
  const c = { x: from.x + from.w / 2 + s.x * (from.w / 2 + gap + w / 2), y: from.y + from.h / 2 + s.y * (from.h / 2 + gap + h / 2) };
  const boxes = items.filter((i) => i.type !== "line");
  let at = { x: c.x - w / 2, y: c.y - h / 2, w, h };
  for (let k = 1; k < 12 && boxes.some((b) => overlaps({ x: at.x - 8, y: at.y - 8, w: w + 16, h: h + 16 }, b)); k++) {
    const shift = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
    at = { ...at, x: c.x - w / 2 + (s.x ? 0 : shift * (w + 32)), y: c.y - h / 2 + (s.y ? 0 : shift * (h + 28)) };
  }
  const next: ShapeItem = {
    id: newId(),
    type: "shape",
    shape: like?.shape ?? "card",
    x: Math.round(at.x),
    y: Math.round(at.y),
    w,
    h,
    text: "",
    tone: like?.tone ?? "ink",
    fill: like?.fill ?? "paper",
    size: like?.size ?? 15,
    align: like?.align ?? "center",
    ...(like?.bold ? { bold: true } : {}),
  };
  const straight = s.x ? Math.abs(at.y + h / 2 - (from.y + from.h / 2)) < 1 : Math.abs(at.x + w / 2 - (from.x + from.w / 2)) < 1;
  const link = line(from.id, next.id, { headB: true, ...(straight ? { a: { x: 0, y: 0, item: from.id, side } } : {}) });
  return { items: [...items, link, next], id: next.id };
}

export type Guide = { axis: "x" | "y"; at: number; from: number; to: number };

/** Ajuste fino do arraste: encosta bordas e centros nos vizinhos. */
export function snap(moving: Box, others: Box[], tolerance: number): { dx: number; dy: number; guides: Guide[] } {
  const guides: Guide[] = [];
  const axis = (k: "x" | "y") => {
    const [size, cross, crossSize] = k === "x" ? (["w", "y", "h"] as const) : (["h", "x", "w"] as const);
    const mine = [moving[k], moving[k] + moving[size] / 2, moving[k] + moving[size]];
    let best = { d: tolerance + 0.01, at: 0, other: null as Box | null };
    for (const o of others) for (const at of [o[k], o[k] + o[size] / 2, o[k] + o[size]]) for (const m of mine) if (Math.abs(at - m) < Math.abs(best.d)) best = { d: at - m, at, other: o };
    if (!best.other) return 0;
    guides.push({ axis: k, at: best.at, from: Math.min(moving[cross], best.other[cross]) - 12, to: Math.max(moving[cross] + moving[crossSize], best.other[cross] + best.other[crossSize]) + 12 });
    return best.d;
  };
  return { dx: axis("x"), dy: axis("y"), guides };
}

export type AlignTo = "left" | "center" | "right" | "top" | "middle" | "bottom";

export function alignItems(items: Item[], ids: Set<string>, to: AlignTo): Item[] {
  const chosen = items.filter((i) => ids.has(i.id) && i.type !== "line");
  const b = unionBox(chosen);
  if (!b) return items;
  return items.map((i) => {
    if (!ids.has(i.id) || i.type === "line") return i;
    if (to === "left") return { ...i, x: b.x };
    if (to === "right") return { ...i, x: b.x + b.w - i.w };
    if (to === "center") return { ...i, x: b.x + (b.w - i.w) / 2 };
    if (to === "top") return { ...i, y: b.y };
    if (to === "bottom") return { ...i, y: b.y + b.h - i.h };
    return { ...i, y: b.y + (b.h - i.h) / 2 };
  });
}

/** Mesma distância entre um item e o próximo; os das pontas ficam onde estão. */
export function distributeItems(items: Item[], ids: Set<string>, axis: "x" | "y"): Item[] {
  const size = axis === "x" ? "w" : "h";
  const chosen = items.filter((i) => ids.has(i.id) && i.type !== "line").sort((a, b) => a[axis] + a[size] / 2 - b[axis] - b[size] / 2);
  if (chosen.length < 3) return items;
  const last = chosen[chosen.length - 1];
  const gap = (last[axis] - chosen[0][axis] - chosen.slice(0, -1).reduce((s, i) => s + i[size], 0)) / (chosen.length - 1);
  const at = new Map<string, number>();
  let run = chosen[0][axis];
  for (const i of chosen) {
    at.set(i.id, Math.round(run));
    run += i[size] + gap;
  }
  return items.map((i) => (at.has(i.id) ? { ...i, [axis]: at.get(i.id)! } : i));
}

const FREE_SIZE = new Set<Item["type"]>(["shape", "chart", "resource"]);

/** Todos do tamanho do maior. Peça, ícone e imagem não deformam: igualam a altura. */
export function matchSize(items: Item[], ids: Set<string>, look: Look): Item[] {
  const chosen = items.filter((i) => ids.has(i.id) && i.type !== "line" && i.type !== "text");
  if (chosen.length < 2) return items;
  const w = Math.max(...chosen.map((i) => i.w));
  const h = Math.max(...chosen.map((i) => i.h));
  const set = new Set(chosen.map((i) => i.id));
  return items.map((i) => {
    if (!set.has(i.id)) return i;
    const [nw, nh] = FREE_SIZE.has(i.type) ? [w, h] : [(i.w * h) / (i.h || 1), h];
    const next = { ...i, w: Math.round(nw), h: Math.round(nh), x: Math.round(i.x + (i.w - nw) / 2), y: Math.round(i.y + (i.h - nh) / 2) };
    return next.type === "shape" ? growToText(next, look) : next;
  });
}

/** Letra arredondada para baixo: a linha que cabia continua cabendo. */
const tenth = (v: number) => Math.floor(v * 10 + 1e-6) / 10;

/** A margem do texto não encolhe junto: abre um pouco a forma em vez de quebrar uma linha que cabia. */
function keepLines(was: ShapeItem, now: ShapeItem, look: Look): ShapeItem {
  if (!was.text || was.shape === "frame") return now;
  const lines = shapeLines(was, look).length;
  let next = now;
  for (let n = 0; n < 16 && shapeLines(next, look).length > lines; n++) next = { ...next, x: next.x - 2, w: next.w + 4 };
  return next;
}

/** Escala em torno de um ponto: lugar, tamanho, letra e espessura mudam juntos. */
export function scaleItems(items: Item[], ids: Set<string>, around: Point, k: number, look: Look): Item[] {
  if (k === 1 || !Number.isFinite(k) || k <= 0) return items;
  const find = finder(items);
  const px = (v: number) => Math.round(around.x + (v - around.x) * k);
  const py = (v: number) => Math.round(around.y + (v - around.y) * k);
  const weight = (v: number) => Math.max(0.5, Math.min(16, Math.round(v * k * 100) / 100));
  return items.map((i): Item => {
    if (i.type === "line") {
      const both = (i.a.item ? ids.has(i.a.item) : ids.has(i.id)) && (i.b.item ? ids.has(i.b.item) : ids.has(i.id));
      if (!ids.has(i.id) && !both) return i;
      const end = (e: LineEnd) => (e.item ? e : { ...e, x: px(e.x), y: py(e.y) });
      const next = { ...i, a: end(i.a), b: end(i.b), weight: weight(i.weight) };
      if (both && i.bend !== undefined) next.bend = lineGeometry(i, find).bendAt?.axis === "x" ? px(i.bend) : py(i.bend);
      return next;
    }
    if (!ids.has(i.id)) return i;
    const box = { x: px(i.x), y: py(i.y), w: Math.max(4, Math.round(i.w * k)), h: Math.max(4, Math.round(i.h * k)) };
    if (i.type === "shape") return growToText(keepLines(i, { ...i, ...box, size: Math.max(8, Math.min(160, tenth(i.size * k))) }, look), look);
    if (i.type === "text") return sizeText({ ...i, ...box, size: Math.max(8, Math.min(240, tenth(i.size * k))) }, look);
    if (i.type === "draw") return { ...i, ...box, weight: Math.max(0.5, Math.min(40, i.weight * k)) };
    if (i.type === "chart") return { ...i, ...box, w: Math.max(200, box.w), h: Math.max(140, box.h) };
    return { ...i, ...box };
  });
}

/** Moldura com nome em volta dos itens, atrás deles e no mesmo grupo. */
export function frameAround(items: Item[], ids: Set<string>, text = "Grupo"): { items: Item[]; group: string; id: string } | null {
  const find = finder(items);
  const b = unionBox(items.filter((i) => ids.has(i.id)).map((i) => itemBounds(i, find)));
  if (!b) return null;
  const group = newId();
  const frame: ShapeItem = { id: newId(), type: "shape", shape: "frame", x: Math.round(b.x - 20), y: Math.round(b.y - FRAME_HEAD - 16), w: Math.round(b.w + 40), h: Math.round(b.h + FRAME_HEAD + 36), text, tone: "blue", fill: "soft", size: 14, align: "left", group };
  const at = items.findIndex((i) => ids.has(i.id));
  const grouped = items.map((i) => (ids.has(i.id) ? { ...i, group } : i));
  return { items: [...grouped.slice(0, at), frame, ...grouped.slice(at)], group, id: frame.id };
}

export function reorder(items: Item[], ids: Set<string>, to: "front" | "back"): Item[] {
  const chosen = items.filter((i) => ids.has(i.id));
  const rest = items.filter((i) => !ids.has(i.id));
  return to === "front" ? [...rest, ...chosen] : [...chosen, ...rest];
}

/** Tira do quadro os textos de diagramas que já não existem. */
export function pruneOutlines(board: Board): Board {
  if (!board.outlines) return board;
  const groups = new Set(board.items.map((i) => i.group));
  const kept = Object.entries(board.outlines).filter(([k]) => groups.has(k));
  if (kept.length === Object.keys(board.outlines).length) return board;
  const { outlines: _, ...rest } = board;
  return kept.length ? { ...rest, outlines: Object.fromEntries(kept) } : rest;
}
