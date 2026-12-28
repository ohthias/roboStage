import type { Board, Box, Item, LineEnd, Point, ShapeItem, Side } from "@/features/thinklab/types";
import { newId } from "./board";
import { boardBounds, itemBounds, lineGeometry, overlaps, unionBox } from "./geometry";
import { line } from "./outline";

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
