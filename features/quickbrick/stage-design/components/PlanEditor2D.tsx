"use client";

import { useRef, useState } from "react";
import { SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { ObjectTop, pathD, PlanFloor, smoothD, StartMark } from "@/features/quickbrick/shared/components/stage/PlanArt";
import type { StageMarking, StageObject, StageSpec, Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { normAngle, rotatePt } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { isZone, type ObjectTemplate } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectFromTemplate, objectSize, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";

export type DesignTool = "select" | "place" | "tape" | "rect" | "circle" | "cross" | "text" | "pen" | "eraser" | "start" | "light" | "measure";
export type SelKind = "object" | "marking" | "drawing" | "light" | "start";
export interface Sel {
  kind: SelKind;
  id: string;
}

interface Props {
  spec: StageSpec;
  specRef: React.RefObject<StageSpec>;
  live: (s: StageSpec) => void;
  commit: (s: StageSpec) => void;
  checkpoint: () => void;
  tool: DesignTool;
  setTool: (t: DesignTool) => void;
  template: ObjectTemplate | null;
  ink: { color: string; width: number };
  grid: boolean;
  snap: boolean;
  selection: Sel[];
  setSelection: (s: Sel[]) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  highlight?: string[];
}

const M = 320;

type Gesture =
  | { kind: "move"; start: Vec2; orig: StageSpec; primary: Sel }
  | { kind: "resize"; id: string; corner: [number, number]; orig: StageObject }
  | { kind: "rotate"; id: string; sel: SelKind }
  | { kind: "light-target"; id: string }
  | { kind: "marquee"; start: Vec2 }
  | { kind: "shape"; mk: "rect" | "circle"; start: Vec2 }
  | { kind: "pen"; pts: Vec2[] }
  | { kind: "measure"; start: Vec2 }
  | { kind: "erase" };

function bbox(o: StageObject) {
  const { w, d } = objectSize(o);
  const r = ((o.rot % 180) + 180) % 180;
  const rotated = Math.abs(r - 90) < 1;
  const hw = (rotated ? d : w) / 2;
  const hd = (rotated ? w : d) / 2;
  return { minX: o.x - hw, maxX: o.x + hw, minY: o.y - hd, maxY: o.y + hd, cx: o.x, cy: o.y };
}

export function translateSel(spec: StageSpec, sel: Sel[], dx: number, dy: number, orig: StageSpec = spec): StageSpec {
  const ids = (k: SelKind) => new Set(sel.filter((s) => s.kind === k).map((s) => s.id));
  const o = ids("object");
  const m = ids("marking");
  const d = ids("drawing");
  const l = ids("light");
  const st = ids("start");
  const lockedLayers = new Set(spec.layers.filter((x) => x.locked).map((x) => x.id));
  return {
    ...spec,
    objects: orig.objects.map((x) => (o.has(x.id) && !x.locked && !lockedLayers.has(x.layerId) ? { ...x, x: x.x + dx, y: x.y + dy } : spec.objects.find((y) => y.id === x.id) ?? x)),
    markings: orig.markings.map((x) => (m.has(x.id) ? { ...x, points: x.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : x)),
    drawings: orig.drawings.map((x) => (d.has(x.id) ? { ...x, points: x.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : x)),
    lights: orig.lights.map((x) => (l.has(x.id) ? { ...x, position: { ...x.position, x: x.position.x + dx, y: x.position.y + dy }, target: { ...x.target, x: x.target.x + dx, y: x.target.y + dy } } : x)),
    startPositions: orig.startPositions.map((x) => (st.has(x.id) ? { ...x, x: x.x + dx, y: x.y + dy } : x)),
  };
}

export default function PlanEditor2D(props: Props) {
  const { spec, specRef, live, commit, checkpoint, tool, template, ink, grid, snap, selection, setSelection, svgRef } = props;
  const W = spec.stage.width;
  const D = spec.stage.depth;
  const gesture = useRef<Gesture | null>(null);
  const [draft, setDraft] = useState<
    | { kind: "shape"; mk: "rect" | "circle"; a: Vec2; b: Vec2 }
    | { kind: "pen"; pts: Vec2[] }
    | { kind: "marquee"; a: Vec2; b: Vec2 }
    | { kind: "measure"; a: Vec2; b: Vec2 }
    | null
  >(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [tape, setTape] = useState<Vec2[]>([]);
  const [cursor, setCursor] = useState<Vec2 | null>(null);
  const isSel = (kind: SelKind, id: string) => selection.some((s) => s.kind === kind && s.id === id);
  const layerLocked = (id: string) => spec.layers.find((l) => l.id === id)?.locked;
  const layerVisible = (id: string) => spec.layers.find((l) => l.id === id)?.visible !== false;

  const step = (e?: { altKey: boolean }) => (snap && !e?.altKey ? 50 : 1);
  const sv = (v: number, e?: { altKey: boolean }) => Math.round(v / step(e)) * step(e);
  const sp = (p: Vec2, e?: { altKey: boolean }) => ({ x: sv(p.x, e), y: sv(p.y, e) });

  function pt(e: { clientX: number; clientY: number }): Vec2 {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const r = p.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }
  const capture = (e: React.PointerEvent) => svgRef.current?.setPointerCapture(e.pointerId);

  function select(s: Sel, additive: boolean) {
    if (additive) setSelection(isSel(s.kind, s.id) ? selection.filter((x) => !(x.kind === s.kind && x.id === s.id)) : [...selection, s]);
    else if (!isSel(s.kind, s.id)) {
      // seleciona o grupo inteiro
      const o = s.kind === "object" ? spec.objects.find((x) => x.id === s.id) : null;
      if (o?.groupId) setSelection(spec.objects.filter((x) => x.groupId === o.groupId).map((x) => ({ kind: "object" as const, id: x.id })));
      else setSelection([s]);
    }
  }

  function onBgDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const p = pt(e);
    if (tool === "select") {
      if (!e.shiftKey) setSelection([]);
      gesture.current = { kind: "marquee", start: p };
      setDraft({ kind: "marquee", a: p, b: p });
      capture(e);
      return;
    }
    if (tool === "place" && template) {
      const o = objectFromTemplate(template, sp(p, e));
      commit({ ...spec, objects: [...spec.objects, o] });
      setSelection([{ kind: "object", id: o.id }]);
      if (!e.shiftKey) props.setTool("select");
      return;
    }
    if (tool === "measure") {
      gesture.current = { kind: "measure", start: sp(p, e) };
      setDraft({ kind: "measure", a: sp(p, e), b: sp(p, e) });
      capture(e);
      return;
    }
    if (tool === "eraser") {
      checkpoint();
      gesture.current = { kind: "erase" };
      capture(e);
      return;
    }
    if (tool === "pen") {
      gesture.current = { kind: "pen", pts: [p] };
      setDraft({ kind: "pen", pts: [p] });
      capture(e);
      return;
    }
    if (tool === "rect" || tool === "circle") {
      const s = sp(p, e);
      gesture.current = { kind: "shape", mk: tool, start: s };
      setDraft({ kind: "shape", mk: tool, a: s, b: s });
      capture(e);
      return;
    }
    if (tool === "tape") {
      const s = sp(p, e);
      const last = tape[tape.length - 1];
      if (!last || Math.hypot(last.x - s.x, last.y - s.y) > 5) setTape([...tape, s]);
      return;
    }
    if (tool === "cross" || tool === "text") {
      const m: StageMarking = { id: uid("mk-"), kind: tool, points: [sp(p, e)], color: tool === "text" && ink.color === "#ffffff" ? "#111827" : ink.color, width: tool === "text" ? 100 : Math.max(20, ink.width), label: tool === "text" ? "Texto" : "", layerId: "layer-floor" };
      commit({ ...spec, markings: [...spec.markings, m] });
      setSelection([{ kind: "marking", id: m.id }]);
      return;
    }
    if (tool === "start") {
      const s = sp(p, e);
      const n = spec.startPositions.length + 1;
      const st = { id: uid("start-"), label: `Início ${n}`, kind: "robot" as const, x: s.x, y: s.y, angle: 0, size: 250, color: ["#2563eb", "#dc2626", "#16a34a", "#9333ea"][n % 4] };
      commit({ ...spec, startPositions: [...spec.startPositions, st] });
      setSelection([{ kind: "start", id: st.id }]);
      return;
    }
    if (tool === "light") {
      const s = sp(p, e);
      const l = { id: uid("light-"), name: `Refletor ${spec.lights.length}`, kind: "spot" as const, position: { x: s.x, y: s.y + 900, z: 2400 }, target: { x: s.x, y: s.y, z: 0 }, color: "#fef3c7", intensity: 3, angle: 25, penumbra: 0.4, castShadow: true, visible: true };
      commit({ ...spec, lights: [...spec.lights, l] });
      setSelection([{ kind: "light", id: l.id }]);
      props.setTool("select");
    }
  }

  function finishTape() {
    if (tape.length >= 2) {
      const m: StageMarking = { id: uid("mk-"), kind: "tape", points: tape, color: ink.color, width: Math.max(5, ink.width), label: "", layerId: "layer-floor" };
      commit({ ...spec, markings: [...spec.markings, m] });
      setSelection([{ kind: "marking", id: m.id }]);
    }
    setTape([]);
  }

  function erase(kind: SelKind, id: string) {
    const s = specRef.current;
    if (kind === "marking") live({ ...s, markings: s.markings.filter((m) => m.id !== id) });
    if (kind === "drawing") live({ ...s, drawings: s.drawings.filter((m) => m.id !== id) });
  }

  function onItemDown(e: React.PointerEvent, s: Sel) {
    if (e.button !== 0) return;
    if (tool === "eraser" && (s.kind === "marking" || s.kind === "drawing")) {
      e.stopPropagation();
      checkpoint();
      gesture.current = { kind: "erase" };
      capture(e);
      erase(s.kind, s.id);
      return;
    }
    if (tool !== "select") return;
    e.stopPropagation();
    select(s, e.shiftKey);
    const o = s.kind === "object" ? spec.objects.find((x) => x.id === s.id) : null;
    if (o && (o.locked || layerLocked(o.layerId))) return;
    checkpoint();
    gesture.current = { kind: "move", start: pt(e), orig: specRef.current, primary: s };
    capture(e);
  }

  function smartSnap(o: StageObject, dx: number, dy: number, others: StageObject[]) {
    const b = bbox(o);
    const xs = [b.minX + dx, b.cx + dx, b.maxX + dx];
    const ys = [b.minY + dy, b.cy + dy, b.maxY + dy];
    let best: { x?: number; y?: number; ddx: number; ddy: number } = { ddx: 0, ddy: 0 };
    let bx = 40;
    let by = 40;
    const tx = [0, W / 2, W];
    const ty = [0, D / 2, D];
    for (const q of others) {
      const c = bbox(q);
      tx.push(c.minX, c.cx, c.maxX);
      ty.push(c.minY, c.cy, c.maxY);
    }
    for (const x of xs)
      for (const t of tx)
        if (Math.abs(t - x) < bx) {
          bx = Math.abs(t - x);
          best = { ...best, x: t, ddx: t - x };
        }
    for (const y of ys)
      for (const t of ty)
        if (Math.abs(t - y) < by) {
          by = Math.abs(t - y);
          best = { ...best, y: t, ddy: t - y };
        }
    return best;
  }

  function onMove(e: React.PointerEvent) {
    const p = pt(e);
    setCursor(p);
    const g = gesture.current;
    if (!g) return;
    const s = specRef.current;
    if (g.kind === "move") {
      let dx = sv(p.x - g.start.x, e);
      let dy = sv(p.y - g.start.y, e);
      const prim = g.primary.kind === "object" ? g.orig.objects.find((o) => o.id === g.primary.id) : null;
      if (prim && snap && !e.altKey) {
        const movingIds = new Set(selection.map((x) => x.id));
        const sn = smartSnap(prim, dx, dy, g.orig.objects.filter((o) => !movingIds.has(o.id) && o.visible && !isZone(o.kind)));
        dx += sn.ddx;
        dy += sn.ddy;
        setGuides({ x: sn.x, y: sn.y });
      }
      live(translateSel(s, selection.length ? selection : [g.primary], dx, dy, g.orig));
    } else if (g.kind === "resize") {
      const o = g.orig;
      const local = rotatePt(p, { x: o.x, y: o.y }, -o.rot);
      const [cx, cy] = g.corner;
      // canto oposto fica fixo
      const fx = o.x - (cx * o.w * o.scale) / 2;
      const fy = o.y - (cy * o.d * o.scale) / 2;
      const nw = Math.max(20, sv(Math.abs(local.x - fx), e));
      const nd = Math.max(20, sv(Math.abs(local.y - fy), e));
      const ncLocal = { x: fx + (cx * nw) / 2, y: fy + (cy * nd) / 2 };
      const nc = rotatePt(ncLocal, { x: o.x, y: o.y }, o.rot);
      live({ ...s, objects: s.objects.map((x) => (x.id === o.id ? { ...x, w: nw / o.scale, d: nd / o.scale, x: Math.round(nc.x), y: Math.round(nc.y) } : x)) });
    } else if (g.kind === "rotate") {
      const target = g.sel === "object" ? s.objects.find((o) => o.id === g.id) : s.startPositions.find((o) => o.id === g.id);
      if (!target) return;
      let a = (Math.atan2(p.y - target.y, p.x - target.x) * 180) / Math.PI + 90;
      if (g.sel === "start") a = (Math.atan2(-(p.x - target.x), p.y - target.y) * 180) / Math.PI;
      a = e.shiftKey ? Math.round(a) : Math.round(a / 15) * 15;
      if (g.sel === "object") live({ ...s, objects: s.objects.map((o) => (o.id === g.id ? { ...o, rot: normAngle(a) } : o)) });
      else live({ ...s, startPositions: s.startPositions.map((o) => (o.id === g.id ? { ...o, angle: normAngle(a) } : o)) });
    } else if (g.kind === "light-target") {
      const q = sp(p, e);
      live({ ...s, lights: s.lights.map((l) => (l.id === g.id ? { ...l, target: { ...l.target, x: q.x, y: q.y } } : l)) });
    } else if (g.kind === "marquee") setDraft({ kind: "marquee", a: g.start, b: p });
    else if (g.kind === "measure") setDraft({ kind: "measure", a: g.start, b: sp(p, e) });
    else if (g.kind === "shape") setDraft({ kind: "shape", mk: g.mk, a: g.start, b: sp(p, e) });
    else if (g.kind === "pen") {
      const last = g.pts[g.pts.length - 1];
      if (Math.hypot(last.x - p.x, last.y - p.y) < 8) return;
      g.pts.push(p);
      setDraft({ kind: "pen", pts: [...g.pts] });
    }
  }

  function onUp(e: React.PointerEvent) {
    const g = gesture.current;
    gesture.current = null;
    setGuides({});
    if (!g) return;
    if (g.kind === "marquee" && draft?.kind === "marquee") {
      const { a, b } = draft;
      const x0 = Math.min(a.x, b.x);
      const x1 = Math.max(a.x, b.x);
      const y0 = Math.min(a.y, b.y);
      const y1 = Math.max(a.y, b.y);
      if (x1 - x0 > 20 || y1 - y0 > 20) {
        const inside = (p: Vec2) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
        const found: Sel[] = [
          ...spec.objects.filter((o) => o.visible && layerVisible(o.layerId) && inside(o)).map((o) => ({ kind: "object" as const, id: o.id })),
          ...spec.markings.filter((m) => m.points.every(inside)).map((m) => ({ kind: "marking" as const, id: m.id })),
          ...spec.startPositions.filter(inside).map((m) => ({ kind: "start" as const, id: m.id })),
        ];
        setSelection(e.shiftKey ? [...selection, ...found] : found);
      }
    } else if (g.kind === "shape" && draft?.kind === "shape") {
      const { a, b } = draft;
      const big = g.mk === "rect" ? Math.abs(a.x - b.x) > 20 && Math.abs(a.y - b.y) > 20 : Math.hypot(a.x - b.x, a.y - b.y) > 20;
      if (big) {
        const m: StageMarking = { id: uid("mk-"), kind: g.mk, points: [a, b], color: ink.color, width: Math.max(5, ink.width), label: "", layerId: "layer-floor" };
        commit({ ...spec, markings: [...spec.markings, m] });
        setSelection([{ kind: "marking", id: m.id }]);
      }
    } else if (g.kind === "pen" && g.pts.length > 1) {
      commit({ ...spec, drawings: [...spec.drawings, { id: uid("dr-"), points: g.pts.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })), color: ink.color, width: ink.width, layerId: "layer-floor" }] });
    }
    if (g.kind !== "measure") setDraft(null);
  }

  const single = selection.length === 1 ? selection[0] : null;
  const selObj = single?.kind === "object" ? spec.objects.find((o) => o.id === single.id) : null;
  const selStart = single?.kind === "start" ? spec.startPositions.find((o) => o.id === single.id) : null;
  const interactive = tool === "select" || tool === "eraser";

  return (
    <svg
      ref={svgRef}
      viewBox={`${-M} ${-M} ${W + 2 * M} ${D + 2 * M}`}
      className={`block h-full w-full touch-none select-none outline-none ${tool === "select" ? "" : "cursor-crosshair"}`}
      role="img"
      aria-label={`Planta do palco, ${W} por ${D} mm`}
      tabIndex={0}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => setCursor(null)}
      onDoubleClick={() => tool === "tape" && finishTape()}
      onKeyDown={(e) => {
        if (tool !== "tape") return;
        if (e.key === "Enter") finishTape();
        else if (e.key === "Escape") setTape([]);
        else if (e.key === "Backspace") setTape(tape.slice(0, -1));
      }}
    >
      <SvgDefs />
      <rect x={-M} y={-M} width={W + 2 * M} height={D + 2 * M} fill="transparent" onPointerDown={onBgDown} />
      {/* réguas */}
      <g className="no-export" pointerEvents="none" fontSize="60" fill="#475569">
        {Array.from({ length: Math.floor(W / 300) + 1 }, (_, i) => (
          <g key={`rx${i}`}>
            <line x1={i * 300} x2={i * 300} y1={-70} y2={-20} stroke="#64748b" strokeWidth="6" />
            <text x={i * 300} y={-90} textAnchor="middle">
              {(i * 0.3).toFixed(1)}
            </text>
          </g>
        ))}
        {Array.from({ length: Math.floor(D / 300) + 1 }, (_, i) => (
          <g key={`ry${i}`}>
            <line y1={i * 300} y2={i * 300} x1={-70} x2={-20} stroke="#64748b" strokeWidth="6" />
            <text y={i * 300 + 20} x={-90} textAnchor="end">
              {(i * 0.3).toFixed(1)}
            </text>
          </g>
        ))}
        <text x={W + 40} y={-90} fontSize="55">
          m
        </text>
      </g>
      <text x={W / 2} y={D + 200} textAnchor="middle" fontSize="80" fontWeight="700" fill="#334155" letterSpacing="20" pointerEvents="none">
        FRENTE · PLATEIA ▼
      </text>
      <g onPointerDown={onBgDown}>
        <PlanFloor spec={{ ...spec, objects: [] }} options={{ grid }} />
      </g>

      {/* marcações e desenhos (área de clique) */}
      {spec.markings.map((m) => {
        if (!layerVisible(m.layerId)) return null;
        const sel = isSel("marking", m.id);
        const [a, b] = m.points;
        const hit =
          m.kind === "tape" ? (
            <path d={pathD(m.points)} fill="none" stroke="transparent" strokeWidth={Math.max(60, m.width + 40)} />
          ) : m.kind === "rect" ? (
            <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(a.x - b.x)} height={Math.abs(a.y - b.y)} fill="transparent" />
          ) : m.kind === "circle" ? (
            <circle cx={a.x} cy={a.y} r={Math.hypot(a.x - b.x, a.y - b.y)} fill="transparent" />
          ) : (
            <rect x={a.x - 80} y={a.y - (m.kind === "text" ? m.width : 80)} width={m.kind === "text" ? Math.max(160, m.label.length * m.width * 0.6) : 160} height={m.kind === "text" ? m.width * 1.3 : 160} fill="transparent" />
          );
        return (
          <g key={m.id} className="no-export" style={{ cursor: interactive ? "move" : undefined }} pointerEvents={interactive ? "all" : "none"} onPointerDown={(e) => onItemDown(e, { kind: "marking", id: m.id })} onPointerEnter={(e) => tool === "eraser" && e.buttons === 1 && erase("marking", m.id)}>
            {sel && (m.kind === "tape" ? <path d={pathD(m.points)} fill="none" stroke="#38bdf8" strokeWidth={m.width + 30} opacity=".5" /> : null)}
            {sel && m.kind !== "tape" && <circle cx={a.x} cy={a.y} r="40" fill="none" stroke="#38bdf8" strokeWidth="12" />}
            {hit}
          </g>
        );
      })}
      {spec.drawings.map((d) =>
        layerVisible(d.layerId) ? (
          <path
            key={d.id}
            className="no-export"
            d={smoothD(d.points)}
            fill="none"
            stroke={isSel("drawing", d.id) ? "#38bdf866" : "transparent"}
            strokeWidth={Math.max(60, d.width + 40)}
            strokeLinecap="round"
            pointerEvents={interactive ? "stroke" : "none"}
            style={{ cursor: interactive ? "move" : undefined }}
            onPointerDown={(e) => onItemDown(e, { kind: "drawing", id: d.id })}
            onPointerEnter={(e) => tool === "eraser" && e.buttons === 1 && erase("drawing", d.id)}
          />
        ) : null,
      )}

      {/* objetos */}
      {[...spec.objects]
        .sort((a, b) => (isZone(a.kind) ? -1 : 0) - (isZone(b.kind) ? -1 : 0) || a.z + a.h - (b.z + b.h))
        .map((o) =>
          o.visible && layerVisible(o.layerId) ? (
            <g key={o.id} onPointerDown={(e) => onItemDown(e, { kind: "object", id: o.id })} style={{ cursor: tool === "select" ? (o.locked ? "not-allowed" : "move") : undefined }} pointerEvents={tool === "select" ? "all" : "none"}>
              <ObjectTop o={o} selected={isSel("object", o.id) || !!props.highlight?.includes(o.id)} />
            </g>
          ) : null,
        )}

      {/* posições iniciais */}
      {spec.startPositions.map((s) => (
        <g key={s.id} onPointerDown={(e) => onItemDown(e, { kind: "start", id: s.id })} pointerEvents={tool === "select" ? "all" : "none"} style={{ cursor: "move" }}>
          <StartMark s={s} />
          {isSel("start", s.id) && <circle className="no-export" cx={s.x} cy={s.y} r={s.size / 2 + 25} fill="none" stroke="#38bdf8" strokeWidth="12" />}
        </g>
      ))}

      {/* luzes (vista de cima) */}
      <g className="no-export">
        {spec.lights
          .filter((l) => l.kind !== "ambient" && l.visible)
          .map((l) => {
            const sel = isSel("light", l.id);
            return (
              <g key={l.id}>
                <line x1={l.position.x} y1={l.position.y} x2={l.target.x} y2={l.target.y} stroke={l.color === "#ffffff" ? "#f59e0b" : l.color} strokeWidth="8" strokeDasharray="30 20" pointerEvents="none" />
                <g onPointerDown={(e) => onItemDown(e, { kind: "light", id: l.id })} style={{ cursor: "move" }}>
                  <circle cx={l.position.x} cy={l.position.y} r="70" fill="#fde68a" stroke={sel ? "#0ea5e9" : "#92400e"} strokeWidth={sel ? 18 : 10} />
                  <text x={l.position.x} y={l.position.y + 25} textAnchor="middle" fontSize="70">
                    💡
                  </text>
                </g>
                {sel && l.kind !== "directional" && (
                  <circle
                    cx={l.target.x}
                    cy={l.target.y}
                    r="45"
                    fill="#0ea5e9"
                    stroke="#fff"
                    strokeWidth="10"
                    style={{ cursor: "crosshair" }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      checkpoint();
                      gesture.current = { kind: "light-target", id: l.id };
                      capture(e);
                    }}
                  />
                )}
              </g>
            );
          })}
      </g>

      {/* alças do objeto selecionado */}
      {selObj && tool === "select" && !selObj.locked && (
        <g className="no-export" transform={`translate(${selObj.x} ${selObj.y}) rotate(${selObj.rot})`}>
          {([[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]).map(([cx, cy]) => (
            <rect
              key={`${cx}${cy}`}
              x={(cx * selObj.w * selObj.scale) / 2 - 35}
              y={(cy * selObj.d * selObj.scale) / 2 - 35}
              width="70"
              height="70"
              fill="#fff"
              stroke="#0ea5e9"
              strokeWidth="12"
              style={{ cursor: "nwse-resize" }}
              onPointerDown={(e) => {
                e.stopPropagation();
                checkpoint();
                gesture.current = { kind: "resize", id: selObj.id, corner: [cx, cy], orig: selObj };
                capture(e);
              }}
            />
          ))}
          <line x1="0" y1={(-selObj.d * selObj.scale) / 2} x2="0" y2={(-selObj.d * selObj.scale) / 2 - 160} stroke="#0ea5e9" strokeWidth="8" />
          <circle
            cx="0"
            cy={(-selObj.d * selObj.scale) / 2 - 160}
            r="45"
            fill="#0ea5e9"
            stroke="#fff"
            strokeWidth="10"
            style={{ cursor: "crosshair" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              checkpoint();
              gesture.current = { kind: "rotate", id: selObj.id, sel: "object" };
              capture(e);
            }}
          >
            <title>Arraste para girar (Shift = livre)</title>
          </circle>
        </g>
      )}
      {selStart && tool === "select" && (
        <circle
          className="no-export"
          cx={selStart.x - Math.sin((selStart.angle * Math.PI) / 180) * (selStart.size / 2 + 120)}
          cy={selStart.y + Math.cos((selStart.angle * Math.PI) / 180) * (selStart.size / 2 + 120)}
          r="45"
          fill="#0ea5e9"
          stroke="#fff"
          strokeWidth="10"
          style={{ cursor: "crosshair" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            checkpoint();
            gesture.current = { kind: "rotate", id: selStart.id, sel: "start" };
            capture(e);
          }}
        />
      )}

      {/* guias, rascunhos e medidas */}
      <g className="no-export" pointerEvents="none">
        {guides.x !== undefined && <line x1={guides.x} x2={guides.x} y1={-M} y2={D + M} stroke="#ec4899" strokeWidth="6" strokeDasharray="30 20" />}
        {guides.y !== undefined && <line y1={guides.y} y2={guides.y} x1={-M} x2={W + M} stroke="#ec4899" strokeWidth="6" strokeDasharray="30 20" />}
        {draft?.kind === "marquee" && <rect x={Math.min(draft.a.x, draft.b.x)} y={Math.min(draft.a.y, draft.b.y)} width={Math.abs(draft.a.x - draft.b.x)} height={Math.abs(draft.a.y - draft.b.y)} fill="#38bdf822" stroke="#0ea5e9" strokeWidth="8" strokeDasharray="30 20" />}
        {draft?.kind === "shape" &&
          (draft.mk === "rect" ? (
            <rect x={Math.min(draft.a.x, draft.b.x)} y={Math.min(draft.a.y, draft.b.y)} width={Math.abs(draft.a.x - draft.b.x)} height={Math.abs(draft.a.y - draft.b.y)} fill={`${ink.color}22`} stroke={ink.color} strokeWidth={ink.width} strokeDasharray="30 20" />
          ) : (
            <circle cx={draft.a.x} cy={draft.a.y} r={Math.hypot(draft.a.x - draft.b.x, draft.a.y - draft.b.y)} fill={`${ink.color}22`} stroke={ink.color} strokeWidth={ink.width} strokeDasharray="30 20" />
          ))}
        {draft?.kind === "pen" && <path d={smoothD(draft.pts)} fill="none" stroke={ink.color} strokeWidth={ink.width} strokeLinecap="round" />}
        {draft?.kind === "measure" && (
          <g>
            <line x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} stroke="#e11d48" strokeWidth="10" />
            <circle cx={draft.a.x} cy={draft.a.y} r="20" fill="#e11d48" />
            <circle cx={draft.b.x} cy={draft.b.y} r="20" fill="#e11d48" />
            <text x={(draft.a.x + draft.b.x) / 2 + 30} y={(draft.a.y + draft.b.y) / 2 - 30} fontSize="80" fontWeight="700" fill="#e11d48" stroke="#fff" strokeWidth="14" paintOrder="stroke">
              {Math.round(Math.hypot(draft.b.x - draft.a.x, draft.b.y - draft.a.y))} mm
            </text>
          </g>
        )}
        {tool === "tape" && tape.length > 0 && <path d={pathD(cursor ? [...tape, sp(cursor)] : tape)} fill="none" stroke={ink.color} strokeWidth={ink.width} strokeDasharray="40 20" opacity=".85" />}
        {cursor && tool !== "select" && (
          <text x={cursor.x + 50} y={cursor.y - 50} fontSize="60" fill="#334155" stroke="#fff" strokeWidth="10" paintOrder="stroke">
            {Math.round(sv(cursor.x))}, {Math.round(sv(cursor.y))} mm
          </text>
        )}
        {tool === "place" && template && cursor && (
          <rect x={sv(cursor.x) - template.w / 2} y={sv(cursor.y) - template.d / 2} width={template.w} height={template.d} fill={`${template.color}55`} stroke={template.color} strokeWidth="10" strokeDasharray="30 20" />
        )}
      </g>
      <text x={W} y={D + 90} textAnchor="end" fontSize="55" fill="#64748b" pointerEvents="none">
        {W} × {D} mm{grid ? " · quadrícula 300 mm · painel 900 mm" : ""}
      </text>
    </svg>
  );
}
