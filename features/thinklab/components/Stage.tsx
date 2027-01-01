"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@robostage/stageui/lib";
import type { Board, Box, Item, LineEnd, LineItem, Look, Point, ShapeItem, ShapeKind, Side } from "../types";
import type { BoardApi } from "../hooks/useBoard";
import { TURNS, growToText, newId, sizeText, turnTo } from "../lib/board";
import { strokeItem, tidyStroke, type Pen } from "../lib/draw";
import { boardBounds, center, corners, hits, itemBounds, lineGeometry, port, shapePath, textBox, unionBox } from "../lib/geometry";
import { finder, moveItems, scaleItems, snap, togglePick, withGroups, type Guide } from "../lib/edit";
import { line } from "../lib/outline";
import { itemSvg, shapeLines } from "../lib/render";
import { LINE_HEIGHT } from "../lib/text";
import { PAPER, toneColors, type Theme } from "../lib/tones";

export type Tool = "select" | "hand" | "line" | "text" | "draw" | "erase" | `shape:${ShapeKind}`;
export type View = { x: number; y: number; zoom: number };

/** A folha, para devolver o foco quando o botão que o tinha some da tela. */
export const SHEET_ID = "thinklab-folha";
export function focusSheet() {
  const go = () => {
    // Quem já começou a escrever na folha não perde o foco no meio da palavra.
    if (!document.activeElement?.hasAttribute("data-sheet-text")) document.getElementById(SHEET_ID)?.focus({ preventScroll: true });
  };
  go();
  // De novo depois do render: fechar um menu ou uma caixinha devolve o foco ao botão, que pode ter sumido.
  requestAnimationFrame(go);
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
const SIDES: Side[] = ["top", "right", "bottom", "left"];
const LINKABLE = new Set<Item["type"]>(["shape", "text", "art", "icon", "emoji", "image", "resource", "chart"]);
const RATIO = new Set<Item["type"]>(["art", "icon", "emoji", "image", "draw"]);

type Corner = "nw" | "ne" | "sw" | "se";
type Gesture =
  | { kind: "pan"; from: Point; view: View }
  | { kind: "pinch"; dist: number; mid: Point; view: View }
  | { kind: "marquee"; from: Point; add: string[] }
  | { kind: "move"; from: Point; ids: Set<string>; base: Item[]; box: Box; others: Box[]; moved: boolean; clicked: string; /** Já estava selecionado antes deste clique. */ again: boolean }
  | { kind: "resize"; corner: Corner; item: Item }
  | { kind: "scale"; ids: Set<string>; base: Item[]; around: Point; from: Point }
  | { kind: "turn"; item: Item; from: number }
  | { kind: "erase"; last: Point }
  | { kind: "end"; id: string; which: "a" | "b" }
  | { kind: "bend"; id: string; axis: "x" | "y"; sides?: [Side, Side] }
  | { kind: "link"; a: LineEnd; from: Point; moved: boolean; side?: Side }
  | { kind: "shape"; shape: ShapeKind; from: Point }
  | { kind: "draw"; points: Point[] };

type StageProps = {
  api: BoardApi;
  theme: Theme;
  tool: Tool;
  onTool: (t: Tool) => void;
  pen: Pen;
  selection: string[];
  /** Escolhendo o que vai para o arquivo: tocar marca e desmarca, nada se move, e o resto fica apagado. */
  picking?: Set<string> | null;
  /** Onde o teclado está enquanto se escolhe. */
  cursorId?: string | null;
  onSelect: (ids: string[]) => void;
  view: View;
  onView: (v: View | ((v: View) => View)) => void;
  onSize: (size: { w: number; h: number }) => void;
  editing: string | null;
  /** `null` termina a edição; quem chama fecha o passo do desfazer. */
  onEdit: (id: string | null) => void;
  /** Duplo clique em algo com painel próprio (gráfico, recurso). */
  onOpen: (item: Item) => void;
  onNext: (id: string, side: Side) => void;
  onDropData: (data: DataTransfer, at: Point) => void;
  /** Arrastando ou desenhando: a barra da seleção sai da frente. */
  onBusy: (busy: boolean) => void;
};

/**
 * A folha do ThinkLab. Cada item é o SVG que `lib/render` devolve; por cima
 * ficam só as alças. Mouse, dedo e caneta passam pelo mesmo caminho.
 */
export function Stage({ api, theme, tool, onTool, pen, picking, cursorId, selection, onSelect, view, onView, onSize, editing, onEdit, onOpen, onNext, onDropData, onBusy }: StageProps) {
  const { board } = api;
  const svg = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [ghost, setGhost] = useState<Item | null>(null);
  const [target, setTarget] = useState<{ id: string; side?: Side } | null>(null);
  const [space, setSpace] = useState(false);
  const [dragging, setDragging] = useState(false);
  const paper = PAPER[theme];
  const find = useMemo(() => finder(board.items), [board.items]);
  const selected = useMemo(() => new Set(selection), [selection]);

  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const observer = new ResizeObserver(() => onSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [onSize]);

  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toBoard = (p: Point): Point => ({ x: (p.x - view.x) / view.zoom, y: (p.y - view.y) / view.zoom });

  // A roda precisa de um ouvinte não passivo: com Ctrl, o navegador daria zoom na página.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const at = { x: e.clientX - r.left, y: e.clientY - r.top };
      const unit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) onView((v) => zoomAt(v, at, v.zoom * Math.exp(-e.deltaY * unit * (Math.abs(e.deltaY) < 40 ? 0.01 : 0.002))));
      else onView((v) => ({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX) * unit, y: v.y - (e.shiftKey ? 0 : e.deltaY) * unit }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [onView]);

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || typing(e.target)) return;
      e.preventDefault();
      setSpace(true);
    };
    const up = (e: KeyboardEvent) => e.code === "Space" && setSpace(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const itemAt = (p: Point, touch: boolean, skip?: string) => {
    const tolerance = (touch ? 14 : 7) / view.zoom;
    for (let i = board.items.length - 1; i >= 0; i--) {
      const item = board.items[i];
      if (item.id !== skip && hits(item, p, tolerance, find)) return item;
    }
    return null;
  };
  const linkTarget = (p: Point, skip?: string) => {
    for (let i = board.items.length - 1; i >= 0; i--) {
      const item = board.items[i];
      if (item.id === skip || !LINKABLE.has(item.type) || !hits(item, p, 14 / view.zoom, find)) continue;
      // Perto do meio de um lado, prende naquele lado; no resto, o ThinkLab escolhe.
      const near = SIDES.find((s) => {
        const q = port(item, s);
        return Math.hypot(q.x - p.x, q.y - p.y) < 16 / view.zoom;
      });
      return { id: item.id, side: near };
    }
    return null;
  };

  /** Apaga os traços por onde a borracha passou. O resto do quadro ela não toca. */
  const erase = (from: Point, to: Point) => {
    const steps = Math.max(1, Math.ceil((Math.hypot(to.x - from.x, to.y - from.y) * view.zoom) / 6));
    const path = Array.from({ length: steps }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / steps, y: from.y + ((to.y - from.y) * (i + 1)) / steps }));
    api.live((b) => {
      const kept = b.items.filter((i) => i.type !== "draw" || !path.some((q) => hits(i, q, 9 / view.zoom + i.weight * (i.pen === "marker" ? 2.5 : 0.5), () => undefined)));
      return kept.length === b.items.length ? b : { ...b, items: kept };
    });
  };

  const start = (e: ReactPointerEvent, g: Gesture) => {
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = g;
    setDragging(true);
    onBusy(true);
  };

  const finish = () => {
    gesture.current = null;
    setMarquee(null);
    setGuides([]);
    setGhost(null);
    setTarget(null);
    setDragging(false);
    onBusy(false);
  };

  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (editing) onEdit(null);
    const at = local(e);
    const p = toBoard(at);
    const touch = e.pointerType === "touch";
    // Clicar na folha tira o foco do que estava sendo digitado nos painéis.
    (document.activeElement as HTMLElement | null)?.blur?.();
    svg.current?.focus({ preventScroll: true });

    if (touch && pointers.current.size === 1) {
      // Segundo dedo: larga o que estava fazendo e vira pinça.
      api.cancel();
      pointers.current.set(e.pointerId, at);
      const [a, b] = [...pointers.current.values()];
      finish();
      start(e, { kind: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view });
      return;
    }
    if (pointers.current.size > 1) return;
    if (tool === "hand" || space || e.button === 1) return start(e, { kind: "pan", from: at, view });
    if (e.button !== 0) return;

    if (tool.startsWith("shape:")) {
      return start(e, { kind: "shape", shape: tool.slice(6) as ShapeKind, from: p });
    }
    if (tool === "draw") return start(e, { kind: "draw", points: [p] });
    if (tool === "erase") {
      api.begin();
      erase(p, p);
      return start(e, { kind: "erase", last: p });
    }
    if (tool === "line") {
      const hit = linkTarget(p);
      return start(e, { kind: "link", a: hit ? { ...p, item: hit.id, side: hit.side } : p, from: p, moved: false });
    }
    if (tool === "text") {
      e.preventDefault();
      const text = sizeText({ id: newId(), type: "text", x: p.x, y: p.y - 14, w: 0, h: 0, text: "", tone: "ink", size: 20, align: "left" }, board.look);
      onTool("select");
      api.begin();
      api.live((b) => ({ ...b, items: [...b.items, text] }));
      onSelect([text.id]);
      onEdit(text.id);
      return;
    }

    const hit = itemAt(p, touch);
    if (!hit) {
      const adds = e.shiftKey || !!picking;
      if (!adds) onSelect([]);
      // No celular, arrastar o vazio move a folha; no computador, seleciona.
      return start(e, touch ? { kind: "pan", from: at, view } : { kind: "marquee", from: p, add: adds ? selection : [] });
    }
    if (picking) return onSelect(togglePick(board.items, selection, hit.id));
    const family = withGroups(board.items, [hit.id]);
    if (e.shiftKey) {
      onSelect(selected.has(hit.id) ? selection.filter((id) => !family.includes(id)) : [...new Set([...selection, ...family])]);
      return;
    }
    const ids = selected.has(hit.id) ? selection : family;
    if (!selected.has(hit.id)) onSelect(ids);
    const set = new Set(ids);
    // Moldura leva junto o que está dentro dela.
    for (const f of board.items) if (set.has(f.id) && f.type === "shape" && f.shape === "frame") for (const i of board.items) if (i.type !== "line" && inside(itemBounds(i, find), f)) set.add(i.id);
    const moving = board.items.filter((i) => set.has(i.id));
    const screen: Box = { x: -view.x / view.zoom, y: -view.y / view.zoom, w: svg.current!.clientWidth / view.zoom, h: svg.current!.clientHeight / view.zoom };
    api.begin();
    start(e, {
      kind: "move",
      from: p,
      ids: set,
      base: board.items,
      box: unionBox(moving.map((i) => itemBounds(i, find)))!,
      others: board.items.filter((i) => !set.has(i.id) && i.type !== "line" && i.x < screen.x + screen.w && i.x + i.w > screen.x && i.y < screen.y + screen.h && i.y + i.h > screen.y).slice(-200),
      moved: false,
      clicked: hit.id,
      again: selected.has(hit.id),
    });
  };

  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, local(e));
    if (!g) {
      if (tool === "line") setTarget(linkTarget(toBoard(local(e))));
      return;
    }
    const at = local(e);
    const p = toBoard(at);
    switch (g.kind) {
      case "pan":
        onView({ ...g.view, x: g.view.x + at.x - g.from.x, y: g.view.y + at.y - g.from.y });
        return;
      case "pinch": {
        const [a, b] = [...pointers.current.values()];
        if (!a || !b) return;
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const next = zoomAt(g.view, g.mid, g.view.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist));
        onView({ ...next, x: next.x + mid.x - g.mid.x, y: next.y + mid.y - g.mid.y });
        return;
      }
      case "marquee": {
        const box = boxOf(g.from, p);
        setMarquee(box);
        const caught = board.items.filter((i) => inside(itemBounds(i, find), box));
        onSelect([...new Set([...g.add, ...withGroups(board.items, caught.map((i) => i.id))])]);
        return;
      }
      case "move": {
        let dx = p.x - g.from.x;
        let dy = p.y - g.from.y;
        if (!g.moved && Math.hypot(dx, dy) * view.zoom < 4) return;
        g.moved = true;
        if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
        if (e.altKey) setGuides([]);
        else {
          const s = snap({ ...g.box, x: g.box.x + dx, y: g.box.y + dy }, g.others, 6 / view.zoom);
          if (!(e.shiftKey && dx === 0)) dx += s.dx;
          if (!(e.shiftKey && dy === 0)) dy += s.dy;
          setGuides(s.guides);
        }
        api.live((b) => ({ ...b, items: moveItems(g.base, g.ids, Math.round(dx), Math.round(dy)) }));
        return;
      }
      case "resize": {
        const next = resize(g.item, g.corner, p, e.shiftKey, board.look);
        api.live((b) => ({ ...b, items: b.items.map((i) => (i.id === next.id ? next : i)) }));
        return;
      }
      case "scale": {
        // Projeção na diagonal: a escala acompanha o dedo sem saltar de um eixo para o outro.
        const d = { x: g.from.x - g.around.x, y: g.from.y - g.around.y };
        const k = Math.max(0.05, Math.min(20, ((p.x - g.around.x) * d.x + (p.y - g.around.y) * d.y) / (d.x * d.x + d.y * d.y || 1)));
        api.live((b) => ({ ...b, items: scaleItems(g.base, g.ids, g.around, k, b.look) }));
        return;
      }
      case "turn": {
        const c = center(g.item);
        let rot = (g.item.rot ?? 0) + (Math.atan2(p.y - c.y, p.x - c.x) - g.from) * (180 / Math.PI);
        rot = e.shiftKey ? Math.round(rot / 15) * 15 : rot;
        rot = turnTo(rot);
        if (Math.abs(rot) < 3) rot = 0;
        api.live((b) => ({ ...b, items: b.items.map((i) => (i.id === g.item.id ? { ...i, rot: rot || undefined } : i)) }));
        return;
      }
      case "erase":
        erase(g.last, p);
        g.last = p;
        return;
      case "end": {
        const l = find(g.id) as LineItem;
        const hit = linkTarget(p, l[g.which === "a" ? "b" : "a"].item);
        setTarget(hit);
        const end: LineEnd = hit ? { ...p, item: hit.id, ...(hit.side ? { side: hit.side } : {}) } : p;
        api.live((b) => ({
          ...b,
          items: b.items.map((i) => {
            if (i.id !== g.id || i.type !== "line") return i;
            const { bend: _, ...rest } = i;
            return { ...rest, [g.which]: end } as LineItem;
          }),
        }));
        return;
      }
      case "bend":
        api.live((b) => ({
          ...b,
          items: b.items.map((i) => (i.id === g.id && i.type === "line" ? { ...i, bend: Math.round(g.axis === "x" ? p.x : p.y), ...(g.sides ? { a: { ...i.a, side: g.sides[0] }, b: { ...i.b, side: g.sides[1] } } : {}) } : i)),
        }));
        return;
      case "link": {
        if (!g.moved && Math.hypot(p.x - g.from.x, p.y - g.from.y) * view.zoom < 6) return;
        g.moved = true;
        const hit = linkTarget(p, g.a.item);
        setTarget(hit);
        setGhost(line("", "", { a: g.a, b: hit ? { ...p, item: hit.id, side: hit.side } : p, headB: true }));
        return;
      }
      case "shape": {
        const b = boxOf(g.from, p);
        setGhost({ id: "ghost", type: "shape", shape: g.shape, ...b, w: Math.max(8, b.w), h: Math.max(8, b.h), text: "", tone: "ink", fill: "paper", size: 15, align: "center" });
        return;
      }
      case "draw": {
        // Eventos agrupados: o traço rápido não perde pontos.
        const list = e.nativeEvent.getCoalescedEvents?.() ?? [];
        for (const q of list.length ? list : [e.nativeEvent]) {
          const pt = toBoard(local(q));
          const last = g.points[g.points.length - 1];
          if (Math.hypot(pt.x - last.x, pt.y - last.y) * view.zoom > 2.5) g.points.push(pt);
        }
        setGhost(strokeItem(e.shiftKey ? [g.points[0], p] : g.points, pen, "ghost"));
        return;
      }
    }
  };

  const up = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch" && pointers.current.size) {
      const rest = [...pointers.current.values()][0];
      gesture.current = { kind: "pan", from: rest, view };
      return;
    }
    const p = toBoard(local(e));
    finish();
    const add = (item: Item, edit = false) => {
      // Moldura nova vai para trás: ela é o fundo do que já está ali.
      const back = item.type === "shape" && item.shape === "frame";
      onTool("select");
      if (edit) api.begin();
      (edit ? api.live : api.commit)((b) => ({ ...b, items: back ? [item, ...b.items] : [...b.items, item] }));
      onSelect([item.id]);
      if (edit) onEdit(item.id);
    };
    switch (g.kind) {
      case "move":
        api.end();
        // Primeiro clique pega o grupo; o segundo, sem arrastar, entra nele e fica só com o item.
        if (!g.moved && g.again && g.ids.size > 1 && find(g.clicked)?.group && e.button === 0) onSelect([g.clicked]);
        return;
      case "resize":
      case "scale":
      case "turn":
      case "erase":
      case "end":
      case "bend":
        api.end();
        return;
      case "shape": {
        const b = boxOf(g.from, p);
        const [w, h] = shapeSize(g.shape);
        const box = b.w * view.zoom < 12 && b.h * view.zoom < 12 ? { x: Math.round(g.from.x - w / 2), y: Math.round(g.from.y - h / 2), w, h } : { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(Math.max(24, b.w)), h: Math.round(Math.max(24, b.h)) };
        add(newShape(g.shape, box), true);
        return;
      }
      case "draw": {
        const points = e.shiftKey ? [g.points[0], p] : g.points;
        const item = (pen.tidy && pen.kind === "pen" && !e.shiftKey && tidyStroke(points, pen)) || strokeItem(points, pen);
        // A caneta continua na mão: quase todo desenho tem mais de um traço.
        if (item) api.commit((b) => ({ ...b, items: [...b.items, item] }));
        return;
      }
      case "link": {
        if (!g.moved) {
          if (g.side && g.a.item) onNext(g.a.item, g.side);
          return;
        }
        const hit = linkTarget(p, g.a.item);
        if (Math.hypot(p.x - g.from.x, p.y - g.from.y) * view.zoom < 12 && !hit) return;
        add(line("", "", { a: g.a, b: hit ? { ...p, item: hit.id, ...(hit.side ? { side: hit.side } : {}) } : p, headB: true }));
        return;
      }
    }
  };

  const doubleClick = (e: React.MouseEvent) => {
    if (tool !== "select" || picking) return;
    const p = toBoard(local(e));
    const hit = itemAt(p, false);
    if (!hit) {
      const text = sizeText({ id: newId(), type: "text", x: p.x, y: p.y - 14, w: 0, h: 0, text: "", tone: "ink", size: 20, align: "left" }, board.look);
      api.begin();
      api.live((b) => ({ ...b, items: [...b.items, text] }));
      onSelect([text.id]);
      onEdit(text.id);
      return;
    }
    onSelect([hit.id]);
    if (hit.type === "shape" || hit.type === "text" || hit.type === "line") {
      api.begin();
      onEdit(hit.id);
    } else onOpen(hit);
  };

  const handle = 9 / view.zoom;
  const only = selection.length === 1 ? find(selection[0]) : undefined;
  const frame = useMemo(() => unionBox(selection.flatMap((id) => (find(id) ? [itemBounds(find(id)!, find)] : []))), [selection, find]);
  const accent = toneColors("blue", theme).line;
  const showHandles = tool === "select" && !picking && !editing && !dragging;
  const turned = only?.rot ? only : undefined;
  const chosen = new Set(selection);
  const scalable = selection.length > 1 && !!frame && selection.some((id) => find(id)?.type !== "line");
  const cursor = tool === "hand" || space ? (dragging ? "grabbing" : "grab") : tool === "select" ? "default" : tool === "text" ? "text" : "crosshair";

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: paper.paper }}>
      <svg
        ref={svg}
        id={SHEET_ID}
        tabIndex={0}
        role="application"
        aria-roledescription="folha de desenho"
        aria-label={`Folha com ${board.items.length} ${board.items.length === 1 ? "item" : "itens"}. N passa pelos itens, Enter edita, setas movem, interrogação mostra os atalhos.`}
        className="absolute inset-0 size-full touch-none select-none outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        style={{ cursor }}
        onPointerDown={down}
        // No toque, o clique simulado vem depois do pointerup e roubaria o foco do texto recém-aberto.
        onMouseDown={(e) => e.preventDefault()}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          api.cancel();
          finish();
        }}
        onDoubleClick={doubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onDropData(e.dataTransfer, toBoard(local(e)));
        }}
      >
        <Dots view={view} color={paper.dots} />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
          {board.items.map((i) => (
            <ItemView key={i.id} item={editing === i.id ? hideText(i) : i} hollow={editing === i.id} a={i.type === "line" && i.a.item ? find(i.a.item) : undefined} b={i.type === "line" && i.b.item ? find(i.b.item) : undefined} theme={theme} look={board.look} dim={!!picking && !picking.has(i.id)} />
          ))}
          {ghost && <ItemView item={ghost} a={ghost.type === "line" && ghost.a.item ? find(ghost.a.item) : undefined} b={ghost.type === "line" && ghost.b.item ? find(ghost.b.item) : undefined} theme={theme} look={ghost.type === "draw" ? "clean" : board.look} />}

          {guides.map((g, i) => (
            <path key={i} d={g.axis === "x" ? `M${g.at} ${g.from}V${g.to}` : `M${g.from} ${g.at}H${g.to}`} stroke={toneColors("red", theme).line} strokeWidth={1 / view.zoom} />
          ))}
          {target && <TargetMark item={find(target.id)} side={target.side} color={accent} zoom={view.zoom} />}
          {cursorId && find(cursorId) && <CursorMark box={itemBounds(find(cursorId)!, find)} color={toneColors("red", theme).line} zoom={view.zoom} />}
          {marquee && <rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} fill={accent} fillOpacity={0.08} stroke={accent} strokeWidth={1 / view.zoom} />}

          {frame && !editing && !(only?.type === "line") && (
            // A chave muda com a seleção: o contorno novo aparece aos poucos, sem se arrastar do antigo.
            <g key={selection.join()} pointerEvents="none" className="thinklab-in" style={{ ["--from" as string]: "0px" }}>
              {selection.length > 1 &&
                selection.slice(0, 200).map((id) => {
                  const item = find(id);
                  if (!item || item.type === "line") return null;
                  return <rect key={id} x={item.x} y={item.y} width={item.w} height={item.h} fill="none" stroke={accent} strokeOpacity={0.35} strokeWidth={1 / view.zoom} />;
                })}
              {turned ? <path d={`M${corners(pad(turned, 5 / view.zoom), turned.rot).map((c) => `${c.x} ${c.y}`).join("L")}Z`} fill="none" stroke={accent} strokeWidth={1.5 / view.zoom} /> : <rect x={frame.x - 5 / view.zoom} y={frame.y - 5 / view.zoom} width={frame.w + 10 / view.zoom} height={frame.h + 10 / view.zoom} fill="none" stroke={accent} strokeWidth={1.5 / view.zoom} />}
            </g>
          )}

          {/* Vários itens ou um grupo: a alça muda o tamanho de tudo junto. */}
          {showHandles &&
            scalable &&
            corners(pad(frame, 5 / view.zoom)).map((c, i) => {
              const around = corners(frame)[(i + 2) % 4];
              return <Handle key={i} at={c} size={handle} zoom={view.zoom} color={accent} paper={paper.paper} cursor={i % 2 ? "nesw-resize" : "nwse-resize"} onDown={(e) => (api.begin(), start(e, { kind: "scale", ids: chosen, base: board.items, around, from: corners(frame)[i] }))} />;
            })}

          {showHandles && only && only.type !== "line" && (
            <>
              {(["nw", "ne", "se", "sw"] as Corner[]).map((c, i) => (
                <Handle
                  key={c}
                  at={corners(pad(only, 5 / view.zoom), only.rot)[i]}
                  size={handle}
                  zoom={view.zoom}
                  color={accent}
                  paper={paper.paper}
                  cursor={i % 2 ? "nesw-resize" : "nwse-resize"}
                  // Inclinado, cresce a partir do centro: o canto oposto não teria onde ficar parado.
                  onDown={(e) => (api.begin(), start(e, only.rot ? { kind: "scale", ids: chosen, base: board.items, around: center(only), from: corners(only, only.rot)[i] } : { kind: "resize", corner: c, item: only }))}
                />
              ))}
              {TURNS.has(only.type) && (
                <TurnHandle
                  at={corners(pad(only, 24 / view.zoom), only.rot)[1]}
                  zoom={view.zoom}
                  color={accent}
                  paper={paper.paper}
                  onDown={(e) => {
                    const p = toBoard(local(e));
                    api.begin();
                    start(e, { kind: "turn", item: only, from: Math.atan2(p.y - center(only).y, p.x - center(only).x) });
                  }}
                />
              )}
              {only.type !== "draw" && only.type !== "chart" && !only.rot && !(only.type === "shape" && only.shape === "frame") && SIDES.map((s) => <NextHandle key={s} item={only} side={s} zoom={view.zoom} color={accent} paper={paper.paper} onDown={(e) => start(e, { kind: "link", a: { x: 0, y: 0, item: only.id, side: s }, from: toBoard(local(e)), moved: false, side: s })} />)}
            </>
          )}
          {showHandles && only?.type === "line" && (
            <LineHandles
              line={only}
              find={find}
              zoom={view.zoom}
              color={accent}
              paper={paper.paper}
              onEnd={(e, which) => (api.begin(), start(e, { kind: "end", id: only.id, which }))}
              onBend={(e, axis, sides) => (api.begin(), start(e, { kind: "bend", id: only.id, axis, sides }))}
            />
          )}
        </g>
      </svg>
      {editing && find(editing) && <TextEditor key={editing} item={find(editing)!} board={board} view={view} theme={theme} api={api} find={find} onDone={() => onEdit(null)} />}
    </div>
  );
}

/** Tamanho de quem só clicou, sem arrastar. */
const SIZE: Partial<Record<ShapeKind, [number, number]>> = { burst: [140, 140], gear: [140, 140], octagon: [110, 110], bubble: [170, 90], folder: [160, 100], arrow: [170, 84], frame: [420, 280], brick: [160, 64], diamond: [160, 96], ellipse: [120, 120], note: [150, 130], cloud: [170, 110], triangle: [140, 120], data: [130, 90], doc: [140, 90], pill: [140, 46], hexagon: [160, 72] };

export const shapeSize = (shape: ShapeKind): [number, number] => SIZE[shape] ?? [160, 56];

/** Forma nova, com a cara que ela costuma ter. */
export const newShape = (shape: ShapeKind, box: Box): ShapeItem => ({
  id: newId(),
  type: "shape",
  shape,
  ...box,
  text: "",
  ...(shape === "frame" ? { tone: "blue", fill: "soft" } : shape === "note" || shape === "diamond" || shape === "burst" ? { tone: "yellow", fill: "solid" } : { tone: "ink", fill: "paper" }),
  size: 15,
  align: "center",
});

export function zoomAt(v: View, at: Point, zoom: number): View {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
  return { zoom: z, x: at.x - ((at.x - v.x) / v.zoom) * z, y: at.y - ((at.y - v.y) / v.zoom) * z };
}

/** Enquadra o conteúdo, sem passar de 100%. */
export function fitView(box: Box | null, size: { w: number; h: number }, pad = 72): View {
  if (!box || !size.w) return { x: size.w / 2, y: size.h / 2, zoom: 1 };
  const edge = Math.min(pad, size.w * 0.08 + 8);
  const zoom = Math.max(MIN_ZOOM, Math.min(1, (size.w - edge * 2) / Math.max(1, box.w), (size.h - pad * 2) / Math.max(1, box.h)));
  return { zoom, x: size.w / 2 - (box.x + box.w / 2) * zoom, y: size.h / 2 - (box.y + box.h / 2) * zoom };
}

const boxOf = (a: Point, b: Point): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

const inside = (b: Box, o: Box) => b.x >= o.x && b.y >= o.y && b.x + b.w <= o.x + o.w && b.y + b.h <= o.y + o.h;
const pad = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 });

function Handle({ at, size, zoom, color, paper, cursor, onDown }: { at: Point; size: number; zoom: number; color: string; paper: string; cursor: string; onDown: (e: ReactPointerEvent) => void }) {
  return (
    <g style={{ cursor }} onPointerDown={onDown} data-handle="">
      <circle cx={at.x} cy={at.y} r={14 / zoom} fill="transparent" />
      <rect x={at.x - size / 2} y={at.y - size / 2} width={size} height={size} rx={2 / zoom} fill={paper} stroke={color} strokeWidth={1.5 / zoom} />
    </g>
  );
}

function TurnHandle({ at, zoom, color, paper, onDown }: { at: Point; zoom: number; color: string; paper: string; onDown: (e: ReactPointerEvent) => void }) {
  return (
    <g className="cursor-grab" onPointerDown={onDown} data-turn="">
      <title>Inclinar. Com Shift, de 15 em 15 graus.</title>
      <g transform={`translate(${at.x} ${at.y}) scale(${1 / zoom})`}>
        <circle r={13} fill="transparent" />
        <circle r={8.5} fill={paper} stroke={color} strokeWidth={1.25} />
        <path d="M3.8 -1.6A4 4 0 1 0 4 1.2M4.4 -4.2V-1.4H1.6" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

/** Enquanto se digita, a forma e a tarja ficam; as letras quem mostra é o campo. */
const hideText = (i: Item): Item => (i.type === "line" ? { ...i, label: undefined } : i);

function resize(item: Item, corner: Corner, p: Point, square: boolean, look: Look): Item {
  const right = corner.endsWith("e");
  const bottom = corner.startsWith("s");
  const ax = right ? item.x : item.x + item.w;
  const ay = bottom ? item.y : item.y + item.h;
  const min = item.type === "chart" ? 200 : item.type === "resource" ? 90 : 16;
  let w = Math.max(min, right ? p.x - ax : ax - p.x);
  let h = Math.max(min, bottom ? p.y - ay : ay - p.y);
  if (item.type === "text") {
    // Texto muda de largura; a altura sai da quebra de linha.
    const next = sizeText({ ...item, w: Math.max(40, w), wrap: true }, look);
    return { ...next, x: Math.round(right ? ax : ax - next.w), y: item.y };
  }
  if (RATIO.has(item.type) || square) {
    const k = Math.max(w / item.w, h / item.h);
    [w, h] = [item.w * k, item.h * k];
  }
  [w, h] = [Math.round(w), Math.round(h)];
  const next = { ...item, w, h, x: Math.round(right ? ax : ax - w), y: Math.round(bottom ? ay : ay - h) } as Item;
  if (next.type !== "shape") return next;
  const grown = growToText(next, look);
  return bottom ? grown : { ...grown, y: Math.round(ay - grown.h) };
}

/** Só redesenha quando o próprio item (ou, na linha, quem ela liga) muda. */
const ItemView = memo(function ItemView({ item, a, b, theme, look, hollow, dim }: { item: Item; a?: Item; b?: Item; theme: Theme; look: Look; hollow?: boolean; dim?: boolean }) {
  const html = itemSvg(item, { theme, look, find: (id) => (a?.id === id ? a : b?.id === id ? b : undefined) });
  return <g className={cn("thinklab-dim", hollow && "[&_text]:hidden")} style={{ opacity: dim ? 0.22 : 1 }} dangerouslySetInnerHTML={{ __html: html }} />;
});

function Dots({ view, color }: { view: View; color: string }) {
  // A malha dobra de passo quando afasta, para não virar uma mancha.
  let step = 24 * view.zoom;
  while (step < 14) step *= 2;
  while (step > 56) step /= 2;
  return (
    <>
      <pattern id="thinklab-dots" width={step} height={step} patternUnits="userSpaceOnUse" x={view.x % step} y={view.y % step}>
        <circle cx={1} cy={1} r={1} fill={color} />
      </pattern>
      <rect width="100%" height="100%" fill="url(#thinklab-dots)" />
    </>
  );
}

const CursorMark = ({ box, color, zoom }: { box: Box; color: string; zoom: number }) => {
  const b = pad(box, 9 / zoom);
  return <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={3 / zoom} fill="none" stroke={color} strokeWidth={2 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} pointerEvents="none" />;
};

function TargetMark({ item, side, color, zoom }: { item?: Item; side?: Side; color: string; zoom: number }) {
  if (!item) return null;
  const at = side ? port(item, side) : null;
  return (
    <g pointerEvents="none">
      <path d={shapePath(item.type === "shape" ? item.shape : "rect", item)} fill={color} fillOpacity={0.08} stroke={color} strokeWidth={2 / zoom} />
      {at && <circle cx={at.x} cy={at.y} r={5 / zoom} fill={color} />}
    </g>
  );
}

const DELTA: Record<Side, Point> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const SIDE_LABEL: Record<Side, string> = { top: "acima", right: "à direita", bottom: "abaixo", left: "à esquerda" };

/** "+" de cada lado: clique cria o próximo passo, arraste liga a outro item. */
function NextHandle({ item, side, zoom, color, paper, onDown }: { item: Item; side: Side; zoom: number; color: string; paper: string; onDown: (e: ReactPointerEvent) => void }) {
  const d = DELTA[side];
  const gap = 24 / zoom;
  const x = item.x + item.w / 2 + d.x * (item.w / 2 + gap);
  const y = item.y + item.h / 2 + d.y * (item.h / 2 + gap);
  const r = 8.5 / zoom;
  const k = 3.6 / zoom;
  return (
    <g onPointerDown={onDown} className="group cursor-pointer">
      <title>{`Clique: próximo passo ${SIDE_LABEL[side]}. Arraste: ligar.`}</title>
      <circle cx={x} cy={y} r={15 / zoom} fill="transparent" />
      <circle cx={x} cy={y} r={r} fill={paper} stroke={color} strokeWidth={1.25 / zoom} />
      <path d={`M${x - k} ${y}H${x + k}M${x} ${y - k}V${y + k}`} stroke={color} strokeWidth={1.75 / zoom} strokeLinecap="round" />
    </g>
  );
}

function LineHandles({ line: l, find, zoom, color, paper, onEnd, onBend }: { line: LineItem; find: (id: string) => Item | undefined; zoom: number; color: string; paper: string; onEnd: (e: ReactPointerEvent, which: "a" | "b") => void; onBend: (e: ReactPointerEvent, axis: "x" | "y", sides?: [Side, Side]) => void }) {
  const g = lineGeometry(l, find);
  const ends = [
    ["a", g.points[0]],
    ["b", g.points[g.points.length - 1]],
  ] as const;
  return (
    <g>
      {g.bendAt && (
        <g style={{ cursor: g.bendAt.axis === "x" ? "ew-resize" : "ns-resize" }} onPointerDown={(e) => onBend(e, g.bendAt!.axis, g.sides)}>
          <circle cx={g.bendAt.point.x} cy={g.bendAt.point.y} r={14 / zoom} fill="transparent" />
          <circle cx={g.bendAt.point.x} cy={g.bendAt.point.y} r={4.5 / zoom} fill={color} stroke={paper} strokeWidth={1.5 / zoom} />
        </g>
      )}
      {ends.map(([k, p]) => (
        <g key={k} className="cursor-move" onPointerDown={(e) => onEnd(e, k)}>
          <circle cx={p.x} cy={p.y} r={15 / zoom} fill="transparent" />
          <circle cx={p.x} cy={p.y} r={6 / zoom} fill={paper} stroke={color} strokeWidth={2 / zoom} />
        </g>
      ))}
    </g>
  );
}

/** Digitar em cima do próprio desenho, na mesma letra e no mesmo lugar. */
function TextEditor({ item, board, view, theme, api, find, onDone }: { item: Item; board: Board; view: View; theme: Theme; api: BoardApi; find: (id: string) => Item | undefined; onDone: () => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const value = item.type === "shape" || item.type === "text" ? item.text : item.type === "line" ? (item.label ?? "") : "";

  const sideways = board.items.some((l) => {
    if (l.type !== "line" || (l.a.item !== item.id && l.b.item !== item.id)) return false;
    const side = lineGeometry(l, find).sides?.[l.a.item === item.id ? 0 : 1];
    return side === "left" || side === "right";
  });

  const apply = useCallback(
    (text: string) =>
      api.live((b) => ({
        ...b,
        items: b.items.map((i) => {
          if (i.id !== item.id) return i;
          if (i.type === "shape") {
            const grown = growToText({ ...i, text }, b.look);
            // Ligado pelo lado: cresce para cima e para baixo, e a seta continua reta.
            return sideways ? { ...grown, y: Math.round(i.y - (grown.h - i.h) / 2) } : grown;
          }
          if (i.type === "text") return sizeText({ ...i, text }, b.look);
          return i.type === "line" ? { ...i, label: text || undefined } : i;
        }),
      })),
    [api, item.id, sideways],
  );

  useLayoutEffect(() => {
    const el = area.current;
    el?.focus({ preventScroll: true });
    el?.select();
  }, []);

  let box: Box;
  let size = 13;
  let align: "left" | "center" | "right" = "center";
  let bold = false;
  let color: string = PAPER[theme].ink;
  let rows = 1;
  if (item.type === "shape") {
    box = textBox(item.shape, item);
    rows = shapeLines(item, board.look).length;
    ({ size, align } = item);
    bold = !!item.bold;
    if (item.shape === "frame") [size, align, rows] = [14, "left", 1];
    if (item.fill === "solid" || (item.shape === "frame" && value)) color = toneColors(item.tone, theme).onSolid;
    const h = rows * size * LINE_HEIGHT;
    box = { ...box, y: box.y + (box.h - h) / 2, h };
  } else if (item.type === "text") {
    box = { x: item.x, y: item.y, w: item.wrap ? item.w : item.w + size * 3, h: item.h };
    ({ size, align } = item);
    bold = !!item.bold;
    if (item.mark && value.trim()) color = toneColors(item.tone === "ink" ? "yellow" : item.tone, theme).onSolid;
    else if (item.tone !== "ink") color = toneColors(item.tone, theme).line;
    if (!item.wrap && align !== "left") box = { ...box, x: item.x - (align === "center" ? (size * 3) / 2 : size * 3) };
  } else {
    const at = item.type === "line" ? lineGeometry(item, find).labelAt : { x: item.x, y: item.y };
    box = { x: at.x - 80, y: at.y - 12, w: 160, h: 24 };
  }
  const z = view.zoom;
  // Texto inclinado: o campo gira em torno do mesmo centro que o desenho.
  const mid = { x: (item.x + item.w / 2 - box.x) * z, y: (item.y + item.h / 2 - box.y) * z };
  return (
    <textarea
      ref={area}
      data-sheet-text=""
      value={value}
      aria-label={item.type === "line" ? "Texto da seta" : item.type === "shape" && item.shape === "frame" ? "Nome da moldura" : "Texto do item"}
      placeholder={item.type === "line" ? "sim, não, 3 s…" : "Escreva"}
      spellCheck={false}
      maxLength={item.type === "line" ? 200 : item.type === "shape" ? 4000 : 8000}
      onChange={(e) => apply(e.target.value)}
      onBlur={onDone}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey || (item.type === "line" && !e.shiftKey)))) {
          e.preventDefault();
          onDone();
          focusSheet();
        }
      }}
      className={cn("absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-none placeholder:text-current placeholder:opacity-70", item.type === "line" && "rounded-sm")}
      style={{
        left: view.x + box.x * z,
        top: view.y + box.y * z,
        width: box.w,
        height: Math.max(box.h, size * LINE_HEIGHT),
        transform: `${item.rot ? `translate(${mid.x}px, ${mid.y}px) rotate(${item.rot}deg) translate(${-mid.x}px, ${-mid.y}px) ` : ""}scale(${z})`,
        transformOrigin: "0 0",
        fontSize: size,
        lineHeight: LINE_HEIGHT,
        fontWeight: (bold || (item.type === "shape" && item.shape === "frame")) && board.look !== "hand" ? 700 : 400,
        fontFamily: board.look === "hand" ? '"Patrick Hand", sans-serif' : "var(--font-roboto), Roboto, Arial, sans-serif",
        textAlign: align,
        color,
        caretColor: color,
        ...(item.type === "line" ? { backgroundColor: PAPER[theme].paper } : {}),
      }}
    />
  );
}
