import type { Box, Item, LineItem, Side } from "@/features/thinklab/types";
import { measure } from "./text";

/**
 * "Arrumar": põe um diagrama em camadas, na ordem das setas, com o mínimo de
 * cruzamentos. Devolve só posições e caminhos; quem chama aplica nos itens.
 */
export type LayoutNode = { id: string; w: number; h: number };
/** `label`: largura do texto da seta, que precisa caber entre duas camadas na horizontal. */
export type LayoutEdge = { id: string; from: string; to: string; label?: number };
export type Direction = "down" | "right";
export type LayoutResult = {
  at: Map<string, { x: number; y: number }>;
  lines: Map<string, { a: Side; b: Side; bend?: number }>;
};

type N = { id: string; size: number; depth: number; rank: number; pos: number; dummy?: string };

export function layered(nodes: LayoutNode[], edges: LayoutEdge[], direction: Direction = "down"): LayoutResult {
  const down = direction === "down";
  const gap = down ? 44 : 28;
  const rankGap = down ? 52 : Math.max(72, ...edges.map((e) => (e.label ?? 0) + 64));
  const known = new Map(nodes.map((v) => [v.id, v]));
  const real = edges.filter((e) => e.from !== e.to && known.has(e.from) && known.has(e.to));

  // Voltas (repetir, tentar de novo) não contam para as camadas.
  const out = new Map<string, LayoutEdge[]>(nodes.map((v) => [v.id, []]));
  for (const e of real) out.get(e.from)!.push(e);
  const state = new Map<string, 1 | 2>();
  const back = new Set<string>();
  const order: string[] = [];
  const visit = (root: string) => {
    const stack: { id: string; i: number }[] = [{ id: root, i: 0 }];
    state.set(root, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const next = out.get(top.id)![top.i++];
      if (!next) {
        state.set(top.id, 2);
        order.push(top.id);
        stack.pop();
      } else if (state.get(next.to) === 1) back.add(next.id);
      else if (!state.has(next.to)) {
        state.set(next.to, 1);
        stack.push({ id: next.to, i: 0 });
      }
    }
  };
  const incoming = new Set(real.map((e) => e.to));
  for (const v of nodes) if (!incoming.has(v.id) && !state.has(v.id)) visit(v.id);
  for (const v of nodes) if (!state.has(v.id)) visit(v.id);

  const rank = new Map<string, number>(nodes.map((v) => [v.id, 0]));
  for (const id of order.reverse()) for (const e of out.get(id)!) if (!back.has(e.id)) rank.set(e.to, Math.max(rank.get(e.to)!, rank.get(id)! + 1));

  // Seta que pula camadas ganha um lugar em cada uma, para não passar por cima de ninguém.
  const all = new Map<string, N>();
  for (const v of nodes) all.set(v.id, { id: v.id, size: down ? v.w : v.h, depth: down ? v.h : v.w, rank: rank.get(v.id)!, pos: 0 });
  const links: [string, string][] = [];
  const corridors = new Map<string, string[]>();
  for (const e of real) {
    if (back.has(e.id)) continue;
    const [r0, r1] = [rank.get(e.from)!, rank.get(e.to)!];
    let prev = e.from;
    const own: string[] = [];
    for (let r = r0 + 1; r < r1; r++) {
      const id = `\u0000${e.id}:${r}`;
      all.set(id, { id, size: 24, depth: 0, rank: r, pos: 0, dummy: e.id });
      links.push([prev, id]);
      own.push(id);
      prev = id;
    }
    links.push([prev, e.to]);
    if (own.length) corridors.set(e.id, own);
  }

  const ranks: string[][] = [];
  for (const v of all.values()) (ranks[v.rank] ??= []).push(v.id);
  const ups = new Map<string, string[]>();
  const downs = new Map<string, string[]>();
  for (const [a, b] of links) {
    (downs.get(a) ?? downs.set(a, []).get(a)!).push(b);
    (ups.get(b) ?? ups.set(b, []).get(b)!).push(a);
  }

  const index = new Map<string, number>();
  const reindex = () => ranks.forEach((row) => row.forEach((id, i) => index.set(id, i)));
  reindex();
  const sortBy = (row: string[], side: Map<string, string[]>) => {
    const key = new Map(row.map((id) => {
      const near = side.get(id);
      return [id, near?.length ? near.reduce((s, k) => s + index.get(k)!, 0) / near.length : index.get(id)!];
    }));
    row.sort((a, b) => key.get(a)! - key.get(b)! || index.get(a)! - index.get(b)!);
    row.forEach((id, i) => index.set(id, i));
  };
  for (let pass = 0; pass < 6; pass++) {
    if (pass % 2 === 0) for (let r = 1; r < ranks.length; r++) sortBy(ranks[r], ups);
    else for (let r = ranks.length - 2; r >= 0; r--) sortBy(ranks[r], downs);
  }

  for (const row of ranks) {
    let x = 0;
    for (const id of row) {
      const v = all.get(id)!;
      v.pos = x + v.size / 2;
      x += v.size + gap;
    }
    const shift = (x - gap) / 2;
    for (const id of row) all.get(id)!.pos -= shift;
  }
  const settle = (row: string[], side: Map<string, string[]>) => {
    const want = row.map((id) => {
      const near = side.get(id);
      return near?.length ? near.reduce((s, k) => s + all.get(k)!.pos, 0) / near.length : all.get(id)!.pos;
    });
    place(row.map((id) => all.get(id)!), want, gap);
  };
  for (let pass = 0; pass < 10; pass++) {
    if (pass % 2 === 0) for (let r = 1; r < ranks.length; r++) settle(ranks[r], ups);
    else for (let r = ranks.length - 2; r >= 0; r--) settle(ranks[r], downs);
  }
  for (let r = 1; r < ranks.length; r++) settle(ranks[r], ups);

  const at = new Map<string, { x: number; y: number }>();
  const centers: number[] = [];
  let y = 0;
  ranks.forEach((row, r) => {
    const depth = Math.max(...row.map((id) => all.get(id)!.depth), 0);
    centers[r] = y + depth / 2;
    for (const id of row) {
      const v = all.get(id)!;
      if (v.dummy) continue;
      const main = centers[r] - v.depth / 2;
      const cross = v.pos - v.size / 2;
      at.set(id, down ? { x: cross, y: main } : { x: main, y: cross });
    }
    y += depth + rankGap;
  });

  const lines: LayoutResult["lines"] = new Map();
  const [fwd, rev, low, high]: Side[] = down ? ["bottom", "top", "left", "right"] : ["right", "left", "top", "bottom"];
  const reach = (sign: number) => Math.max(...[...all.values()].filter((v) => !v.dummy).map((v) => sign * v.pos + v.size / 2));
  let laneHigh = 0;
  let laneLow = 0;
  const taken = new Map<string, Set<Side>>();
  const take = (id: string, s: Side) => (taken.get(id) ?? taken.set(id, new Set()).get(id)!).add(s);
  for (const e of real) {
    const [a, b] = [all.get(e.from)!, all.get(e.to)!];
    if (back.has(e.id)) continue;
    const corridor = corridors.get(e.id);
    if (corridor) {
      const x = all.get(corridor[Math.floor(corridor.length / 2)])!.pos;
      if (Math.abs(x - a.pos) < 4 && Math.abs(x - b.pos) < 4) lines.set(e.id, { a: fwd, b: rev });
      else {
        const s = Math.abs(x - a.pos) <= a.size / 2 ? fwd : x < a.pos ? low : high;
        lines.set(e.id, { a: s, b: rev, ...(s === fwd ? {} : { bend: x }) });
      }
    } else lines.set(e.id, { a: fwd, b: rev });
    take(e.from, lines.get(e.id)!.a);
  }
  for (const e of real) {
    if (!back.has(e.id)) continue;
    const mid = [...all.values()].reduce((s, v) => s + v.pos, 0) / all.size;
    // Sai pelo lado em que não tem vizinho na mesma camada.
    const row = ranks[all.get(e.from)!.rank].filter((id) => !all.get(id)!.dummy);
    const [first, last] = [row[0] === e.from, row[row.length - 1] === e.from];
    const wantsLow = first !== last ? first : all.get(e.from)!.pos < mid - 1 || (taken.get(e.from)?.has(high) && !taken.get(e.from)?.has(low));
    lines.set(e.id, wantsLow ? { a: low, b: rev, bend: -(reach(-1) + 32 + 18 * laneLow++) } : { a: high, b: rev, bend: reach(1) + 32 + 18 * laneHigh++ });
  }
  return { at, lines };
}

/** Posições mais perto do desejado sem encostar uma na outra (regressão isotônica). */
function place(row: N[], want: number[], gap: number) {
  const offset: number[] = [];
  row.forEach((v, i) => (offset[i] = i ? offset[i - 1] + (row[i - 1].size + v.size) / 2 + gap : 0));
  const blocks: { sum: number; count: number }[] = [];
  want.forEach((w, i) => {
    blocks.push({ sum: w - offset[i], count: 1 });
    while (blocks.length > 1) {
      const [p, q] = blocks.slice(-2);
      if (p.sum / p.count <= q.sum / q.count) break;
      blocks.splice(-2, 2, { sum: p.sum + q.sum, count: p.count + q.count });
    }
  });
  let i = 0;
  for (const b of blocks) for (let k = 0; k < b.count; k++, i++) row[i].pos = b.sum / b.count + offset[i];
}

/** Arruma os itens ligados por setas, mantendo o centro onde estava. */
export function arrange(items: Item[], ids: Set<string> | null, direction: Direction): Item[] {
  const inside = (i: Item) => !ids || ids.has(i.id);
  const lines = items.filter((i): i is LineItem => i.type === "line" && !!i.a.item && !!i.b.item);
  const linked = new Set(lines.flatMap((l) => [l.a.item!, l.b.item!]));
  const nodes = items.filter((i) => i.type !== "line" && linked.has(i.id) && inside(i));
  if (nodes.length < 2) return items;
  const set = new Set(nodes.map((v) => v.id));
  // A posição atual desempata a ordem: arrumar duas vezes dá o mesmo resultado.
  const sorted = [...nodes].sort((a, b) => (direction === "down" ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y));
  const own = lines.filter((l) => set.has(l.a.item!) && set.has(l.b.item!));
  const result = layered(sorted, own.map((l) => ({ id: l.id, from: l.a.item!, to: l.b.item!, label: l.label ? Math.min(160, measure(l.label, { size: 13, look: "clean" })) : 0 })), direction);
  const before = bounds(nodes);
  const placed = nodes.map((v) => ({ ...v, ...result.at.get(v.id)! }));
  const after = bounds(placed);
  const dx = Math.round(before.x + before.w / 2 - after.x - after.w / 2);
  const dy = Math.round(before.y - after.y);
  const moved = new Map(placed.map((v) => [v.id, { ...v, x: Math.round(v.x + dx), y: Math.round(v.y + dy) }]));
  return items.map((i) => {
    const node = moved.get(i.id);
    if (node) return node as Item;
    const way = i.type === "line" ? result.lines.get(i.id) : undefined;
    if (!way || i.type !== "line") return i;
    const { bend: _, ...rest } = i;
    const bend = way.bend === undefined ? {} : { bend: Math.round(way.bend + (direction === "down" ? dx : dy)) };
    return { ...rest, route: i.route === "straight" ? "elbow" : i.route, a: { ...i.a, side: way.a }, b: { ...i.b, side: way.b }, ...bend } as LineItem;
  });
}

function bounds(list: Box[]): Box {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
}
