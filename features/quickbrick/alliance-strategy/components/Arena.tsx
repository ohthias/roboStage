"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { FIELD_INCHES } from "@/features/leagues/ftc/lib/arena";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import type { AlliancePlan, PhaseData, Pose, RobotEl, Scenario, Selection, ToolKey, Vec } from "../types";
import {
  ALLIANCE_HEX,
  clamp,
  clampVec,
  endPose,
  normAngle,
  phaseInfo,
  poseOf,
  robotAlliance,
  robotLabel,
  uid,
  updatePhase,
} from "../lib/model";
import { conflictsAt, dist, poseAt, simplify, suggestDuration, type Conflict, type Crossing } from "../lib/playback";
import { FieldArt, U } from "./FieldArt";

/* ------------------------------------------------------------------ */

export type ArenaChange = (plan: AlliancePlan, mode: "live" | "commit") => void;

export type ArenaView = { zoom: number; cx: number; cy: number };
export const DEFAULT_VIEW: ArenaView = { zoom: 1, cx: 500, cy: 500 };
const BASE = 1300; // lado do viewBox com zoom 1 (campo + ALLIANCE AREAS)

export type ArenaHandle = { svg: SVGSVGElement | null; resetView: () => void; zoomBy: (f: number) => void };

type Props = {
  plan: AlliancePlan;
  scenario: Scenario;
  phase: StrategyPhaseKey;
  tool: ToolKey;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onChange?: ArenaChange;
  checkpoint?: () => void;
  showGrid: boolean;
  showNotes: boolean;
  showPaths: boolean;
  playT: number | null;
  conflicts: Conflict[];
  crossings: Crossing[];
  readOnly?: boolean;
  /** cor dos traços livres */
  inkColor?: string;
  className?: string;
  onViewChange?: (v: ArenaView) => void;
};

type Gesture =
  | { type: "pan"; startClient: Vec; startView: ArenaView; moved: boolean }
  | { type: "pinch"; startDist: number; startView: ArenaView }
  | { type: "move"; kind: "robot" | "objective" | "note" | "region" | "cycle-a" | "cycle-b" | "point"; id: string; index?: number; offset: Vec; started: boolean }
  | { type: "rotate"; id: string; started: boolean }
  | { type: "resize"; id: string; started: boolean }
  | { type: "stroke"; tool: "path" | "draw"; robotId: string | null; points: Vec[] }
  | { type: "box"; tool: "cycle" | "region"; a: Vec; b: Vec };

const deg = (rad: number) => (rad * 180) / Math.PI;

const Arena = forwardRef<ArenaHandle, Props>(function Arena(props, ref) {
  const {
    plan,
    scenario,
    phase,
    tool,
    selection,
    onSelect,
    onChange,
    checkpoint,
    showGrid,
    showNotes,
    showPaths,
    playT,
    conflicts,
    crossings,
    readOnly,
    inkColor = "#111827",
    className,
    onViewChange,
  } = props;

  const svgRef = useRef<SVGSVGElement>(null);
  const fieldRef = useRef<SVGGElement>(null);
  const [view, setView] = useState<ArenaView>(DEFAULT_VIEW);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Vec>());
  const [preview, setPreview] = useState<Gesture | null>(null);
  const planRef = useRef(plan);
  useLayoutEffect(() => {
    planRef.current = plan;
  }, [plan]);

  const ph: PhaseData = scenario.phases[phase];
  const blue = plan.alliance === "blue";
  const rot = blue ? 180 : 0;

  const applyView = useCallback(
    (v: ArenaView) => {
      const zoom = clamp(v.zoom, 1, 5);
      const half = BASE / zoom / 2;
      const lim = (c: number) => clamp(c, -150 + half, U + 150 - half);
      const next = { zoom, cx: zoom === 1 ? 500 : lim(v.cx), cy: zoom === 1 ? 500 : lim(v.cy) };
      viewRef.current = next;
      setView(next);
      onViewChange?.(next);
    },
    [onViewChange],
  );

  useImperativeHandle(
    ref,
    () => ({
      get svg() {
        return svgRef.current;
      },
      resetView: () => applyView(DEFAULT_VIEW),
      zoomBy: (f: number) => applyView({ ...viewRef.current, zoom: viewRef.current.zoom * f }),
    }),
    [applyView],
  );

  /* ----------------------------------------------- coordenadas */

  /** cliente → unidades do campo (0–1000), já desfazendo a rotação da aliança */
  const toField = useCallback((clientX: number, clientY: number): Vec => {
    const svg = svgRef.current;
    const g = fieldRef.current;
    if (!svg || !g) return { x: 0, y: 0 };
    const m = g.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x / U, y: p.y / U };
  }, []);

  /** pixels de tela por unidade de campo (para converter arrastes de pan) */
  const pxPerUnit = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    return Math.min(rect.width, rect.height) / (BASE / viewRef.current.zoom);
  }, []);

  /* ------------------------------------------------- roda do mouse */

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || readOnly) return;
    const onWheel = (e: WheelEvent) => {
      const v = viewRef.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const f = Math.exp(-e.deltaY * 0.0025);
        const before = toField(e.clientX, e.clientY);
        const zoom = clamp(v.zoom * f, 1, 5);
        // mantém o ponto sob o cursor parado (aprox.: ajusta o centro)
        const k = 1 - v.zoom / zoom;
        const bx = blue ? U - before.x * U : before.x * U;
        const by = blue ? U - before.y * U : before.y * U;
        applyView({ zoom, cx: v.cx + (bx - v.cx) * k, cy: v.cy + (by - v.cy) * k });
      } else if (v.zoom > 1) {
        e.preventDefault();
        const s = 1 / pxPerUnit();
        applyView({ ...v, cx: v.cx + e.deltaX * s, cy: v.cy + e.deltaY * s });
      }
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [applyView, toField, pxPerUnit, blue, readOnly]);

  /* ------------------------------------------------------ edição */

  const emit = useCallback(
    (fn: (p: PhaseData) => PhaseData, mode: "live" | "commit") => onChange?.(updatePhase(planRef.current, phase, fn), mode),
    [onChange, phase],
  );

  const defaultRobotId = (): string | null => {
    if (selection?.kind === "robot") return selection.id;
    const owner = selection && ownerOf(selection);
    if (owner) return owner;
    return scenario.robots.find((r) => r.side === "ally")?.id ?? null;
  };
  const ownerOf = (s: NonNullable<Selection>): string | null => {
    if (s.kind === "path") return ph.paths.find((x) => x.id === s.id)?.robotId ?? null;
    if (s.kind === "objective") return ph.objectives.find((x) => x.id === s.id)?.robotId ?? null;
    if (s.kind === "cycle") return ph.cycles.find((x) => x.id === s.id)?.robotId ?? null;
    if (s.kind === "region") return ph.regions.find((x) => x.id === s.id)?.robotId ?? null;
    return null;
  };

  const robotPose = (r: RobotEl): Pose => poseOf(scenario, phase, r.id, plan.alliance);

  const robotAt = (p: Vec): RobotEl | null => {
    let best: RobotEl | null = null;
    let bestD = Infinity;
    for (const r of scenario.robots) {
      const d = dist(robotPose(r), p);
      const rad = Math.max(r.w, r.h) / 2 / FIELD_INCHES;
      if (d < rad * 1.1 && d < bestD) {
        best = r;
        bestD = d;
      }
    }
    return best;
  };

  const eraseEl = (kind: string, id: string) => {
    if (kind === "robot") return; // robôs saem pelo painel
    emit((p) => {
      const key = ({ path: "paths", objective: "objectives", cycle: "cycles", region: "regions", drawing: "drawings", note: "notes" } as const)[
        kind as "path" | "objective" | "cycle" | "region" | "drawing" | "note"
      ];
      if (!key) return p;
      return { ...p, [key]: (p[key] as { id: string }[]).filter((x) => x.id !== id) };
    }, "commit");
    if (selection?.id === id) onSelect(null);
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (readOnly) return;
    if (e.button === 2) return;
    const svg = svgRef.current!;
    svg.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // dois dedos: pinça
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: "pinch", startDist: Math.hypot(a.x - b.x, a.y - b.y), startView: viewRef.current };
      setPreview(null);
      return;
    }

    const p = toField(e.clientX, e.clientY);
    const target = (e.target as Element).closest<SVGElement>("[data-el]");
    const kind = target?.dataset.el;
    const id = target?.dataset.id ?? "";
    const handle = target?.dataset.handle;

    // botão do meio sempre move a visão
    if (e.button === 1) {
      gesture.current = { type: "pan", startClient: { x: e.clientX, y: e.clientY }, startView: viewRef.current, moved: false };
      return;
    }

    if (tool === "erase") {
      if (kind && id) eraseEl(kind, id);
      return;
    }

    if (tool === "select" || tool === "robot") {
      if (kind === "robot" && handle === "rotate") {
        gesture.current = { type: "rotate", id, started: false };
        return;
      }
      if (kind === "region" && handle === "resize") {
        gesture.current = { type: "resize", id, started: false };
        return;
      }
      if (kind === "path" && handle?.startsWith("pt")) {
        const index = Number(handle.slice(2));
        if (e.detail >= 2) {
          // duplo clique no ponto: remove (mantém ao menos 2)
          emit((x) => ({ ...x, paths: x.paths.map((pp) => (pp.id === id && pp.points.length > 2 ? { ...pp, points: pp.points.filter((_, i) => i !== index) } : pp)) }), "commit");
          return;
        }
        onSelect({ kind: "path", id });
        gesture.current = { type: "move", kind: "point", id, index, offset: { x: 0, y: 0 }, started: false };
        return;
      }
      if (kind && id) {
        const el = kind as NonNullable<Selection>["kind"];
        onSelect({ kind: el, id });
        if (kind === "path" && e.detail >= 2) {
          // duplo clique na linha: insere ponto no segmento mais próximo
          emit((x) => ({ ...x, paths: x.paths.map((pp) => (pp.id === id ? { ...pp, points: insertPoint(pp.points, p) } : pp)) }), "commit");
          return;
        }
        const anchor = anchorOf(kind, id, handle);
        if (anchor) {
          const mk = kind === "cycle" ? (handle === "b" ? "cycle-b" : "cycle-a") : (kind as "robot" | "objective" | "note" | "region");
          if (kind !== "path" && kind !== "drawing") {
            gesture.current = { type: "move", kind: mk, id, offset: { x: anchor.x - p.x, y: anchor.y - p.y }, started: false };
          }
        }
        return;
      }
      if (tool === "robot") {
        const rid = defaultRobotId();
        if (rid) {
          emit((x) => ({ ...x, poses: { ...x.poses, [rid]: { ...poseOf(scenario, phase, rid, plan.alliance), ...clampVec(p) } } }), "commit");
          onSelect({ kind: "robot", id: rid });
        }
        return;
      }
      gesture.current = { type: "pan", startClient: { x: e.clientX, y: e.clientY }, startView: viewRef.current, moved: false };
      return;
    }

    if (tool === "path") {
      const hit = robotAt(p);
      const rid = hit?.id ?? defaultRobotId();
      if (!rid) return;
      const r = scenario.robots.find((x) => x.id === rid)!;
      const start = robotPose(r);
      gesture.current = { type: "stroke", tool: "path", robotId: rid, points: [{ x: start.x, y: start.y }, clampVec(p)] };
      setPreview(gesture.current);
      return;
    }
    if (tool === "draw") {
      gesture.current = { type: "stroke", tool: "draw", robotId: null, points: [clampVec(p)] };
      setPreview(gesture.current);
      return;
    }
    if (tool === "cycle" || tool === "region") {
      gesture.current = { type: "box", tool, a: clampVec(p), b: clampVec(p) };
      setPreview(gesture.current);
      return;
    }
    if (tool === "objective") {
      const rid = defaultRobotId();
      const role = rid ? ph.roles[rid] : undefined;
      const label = role === "park" ? "PARK" : role === "flower" ? "FLOWER" : role === "garden" ? "GARDEN" : role === "hive" ? "TIP na HIVE" : "Objetivo";
      const nid = uid("o");
      emit((x) => ({ ...x, objectives: [...x.objectives, { id: nid, robotId: rid, pos: clampVec(p), label, kind: role === "park" ? "park" : "score", priority: 1 }] }), "commit");
      onSelect({ kind: "objective", id: nid });
      return;
    }
    if (tool === "note") {
      const nid = uid("n");
      emit((x) => ({ ...x, notes: [...x.notes, { id: nid, pos: clampVec(p), text: "Nova anotação" }] }), "commit");
      onSelect({ kind: "note", id: nid });
    }
  };

  const anchorOf = (kind: string, id: string, handle?: string): Vec | null => {
    if (kind === "robot") {
      const r = scenario.robots.find((x) => x.id === id);
      return r ? robotPose(r) : null;
    }
    if (kind === "objective") return ph.objectives.find((x) => x.id === id)?.pos ?? null;
    if (kind === "note") return ph.notes.find((x) => x.id === id)?.pos ?? null;
    if (kind === "region") {
      const g = ph.regions.find((x) => x.id === id);
      return g ? { x: g.x, y: g.y } : null;
    }
    if (kind === "cycle") {
      const c = ph.cycles.find((x) => x.id === id);
      return c ? (handle === "b" ? c.b : c.a) : null;
    }
    if (kind === "path" || kind === "drawing") return { x: 0, y: 0 };
    return null;
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (readOnly) return;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      const pts = [...pointers.current.values()];
      if (pts.length < 2) return;
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      applyView({ ...g.startView, zoom: g.startView.zoom * (d / Math.max(1, g.startDist)) });
      return;
    }
    if (g.type === "pan") {
      const dx = e.clientX - g.startClient.x;
      const dy = e.clientY - g.startClient.y;
      if (Math.hypot(dx, dy) > 3) g.moved = true;
      if (g.startView.zoom > 1) {
        const s = 1 / pxPerUnit();
        applyView({ ...g.startView, cx: g.startView.cx - dx * s, cy: g.startView.cy - dy * s });
      }
      return;
    }
    const p = toField(e.clientX, e.clientY);
    if (g.type === "stroke") {
      const last = g.points[g.points.length - 1];
      if (dist(last, p) > 0.004) {
        g.points.push(clampVec(p));
        setPreview({ ...g, points: g.points.slice() });
      }
      return;
    }
    if (g.type === "box") {
      g.b = clampVec(p);
      setPreview({ ...g });
      return;
    }
    if (g.type === "rotate") {
      if (!g.started) {
        checkpoint?.();
        g.started = true;
      }
      const r = scenario.robots.find((x) => x.id === g.id);
      if (!r) return;
      const c = robotPose(r);
      let theta = deg(Math.atan2(p.y - c.y, p.x - c.x));
      if (e.shiftKey) theta = Math.round(theta / 15) * 15;
      emit((x) => ({ ...x, poses: { ...x.poses, [g.id]: { ...c, theta: normAngle(theta) } } }), "live");
      return;
    }
    if (g.type === "resize") {
      if (!g.started) {
        checkpoint?.();
        g.started = true;
      }
      emit((x) => ({ ...x, regions: x.regions.map((rg) => (rg.id === g.id ? { ...rg, w: clamp(p.x - rg.x, 0.02, 1 - rg.x), h: clamp(p.y - rg.y, 0.02, 1 - rg.y) } : rg)) }), "live");
      return;
    }
    if (g.type === "move") {
      if (!g.started) {
        checkpoint?.();
        g.started = true;
      }
      const q = clampVec({ x: p.x + g.offset.x, y: p.y + g.offset.y });
      emit((x) => {
        switch (g.kind) {
          case "robot":
            return { ...x, poses: { ...x.poses, [g.id]: { ...poseOf(scenario, phase, g.id, plan.alliance), ...q } } };
          case "objective":
            return { ...x, objectives: x.objectives.map((o) => (o.id === g.id ? { ...o, pos: q } : o)) };
          case "note":
            return { ...x, notes: x.notes.map((o) => (o.id === g.id ? { ...o, pos: q } : o)) };
          case "region":
            return { ...x, regions: x.regions.map((o) => (o.id === g.id ? { ...o, x: clamp(q.x, 0, 1 - o.w), y: clamp(q.y, 0, 1 - o.h) } : o)) };
          case "cycle-a":
            return { ...x, cycles: x.cycles.map((o) => (o.id === g.id ? { ...o, a: q } : o)) };
          case "cycle-b":
            return { ...x, cycles: x.cycles.map((o) => (o.id === g.id ? { ...o, b: q } : o)) };
          case "point":
            return { ...x, paths: x.paths.map((o) => (o.id === g.id ? { ...o, points: o.points.map((pt, i) => (i === g.index ? q : pt)) } : o)) };
        }
      }, "live");
    }
  };

  const endGesture = (e: RPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size > 0 && g?.type === "pinch") return;
    gesture.current = null;
    setPreview(null);
    if (!g || readOnly) return;
    if (g.type === "pan" && !g.moved && (tool === "select" || tool === "robot")) onSelect(null);
    if (g.type === "stroke") {
      if (g.tool === "path" && g.robotId) {
        const pts = simplify(g.points, 0.006);
        const rid = g.robotId;
        if (pts.length < 2 || dist(pts[0], pts[pts.length - 1]) < 0.015) return;
        const existing = ph.paths.find((x) => x.robotId === rid);
        const pid = existing?.id ?? uid("p");
        const duration = Math.min(suggestDuration(pts), Math.max(1, phaseInfo(phase).seconds));
        emit((x) => ({ ...x, paths: [...x.paths.filter((pp) => pp.robotId !== rid), { id: pid, robotId: rid, points: pts, duration }] }), "commit");
        onSelect({ kind: "path", id: pid });
      } else if (g.tool === "draw" && g.points.length > 1) {
        const pts = simplify(g.points, 0.002);
        emit((x) => ({ ...x, drawings: [...x.drawings, { id: uid("d"), points: pts, color: inkColor }] }), "commit");
      }
    }
    if (g.type === "box") {
      if (g.tool === "cycle" && dist(g.a, g.b) > 0.03) {
        const rid = defaultRobotId();
        const nid = uid("c");
        emit((x) => ({ ...x, cycles: [...x.cycles, { id: nid, robotId: rid, a: g.a, b: g.b, reps: 3, label: "Ciclo" }] }), "commit");
        onSelect({ kind: "cycle", id: nid });
      }
      if (g.tool === "region") {
        const x0 = Math.min(g.a.x, g.b.x);
        const y0 = Math.min(g.a.y, g.b.y);
        const w = Math.abs(g.a.x - g.b.x);
        const h = Math.abs(g.a.y - g.b.y);
        if (w > 0.02 && h > 0.02) {
          const nid = uid("g");
          emit((x) => ({ ...x, regions: [...x.regions, { id: nid, robotId: defaultRobotId(), x: x0, y: y0, w, h, label: "Região" }] }), "commit");
          onSelect({ kind: "region", id: nid });
        }
      }
    }
  };

  /* ------------------------------------------------------ desenho */

  const v = view;
  const half = BASE / v.zoom / 2;
  const viewBox = `${v.cx - half} ${v.cy - half} ${half * 2} ${half * 2}`;
  const upright = (x: number, y: number) => (rot ? `rotate(180 ${x} ${y})` : undefined);
  const robotColor = (id: string | null) => scenario.robots.find((r) => r.id === id)?.color ?? "var(--color-base-content)";
  const sel = (kind: string, id: string) => selection?.kind === kind && selection.id === id;
  const playing = playT != null;
  const activeConflicts = playing ? conflictsAt(conflicts, playT) : [];
  const editing = !readOnly;
  const cursor = readOnly ? "default" : tool === "select" ? "default" : tool === "erase" ? "not-allowed" : "crosshair";

  const markerIds = useMemo(() => scenario.robots.map((r) => ({ id: r.id, color: r.color })), [scenario.robots]);

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className={className}
      style={{ touchAction: "none", cursor }}
      role="application"
      aria-roledescription="arena interativa"
      aria-label={`Arena BIOBUZZ, aliança ${blue ? "azul" : "vermelha"}, fase ${phaseInfo(phase).label}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onContextMenu={(e) => e.preventDefault()}
    >
      <defs>
        {markerIds.map((m) => (
          <marker key={m.id} id={`arrow-${m.id}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={m.color} />
          </marker>
        ))}
        <marker id="arrow-ink" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-base-content)" />
        </marker>
      </defs>

      <g ref={fieldRef} transform={rot ? `rotate(180 ${U / 2} ${U / 2})` : undefined}>
        <FieldArt grid={showGrid} flipped={blue} />

        {/* regiões */}
        {ph.regions.map((g) => {
          const c = robotColor(g.robotId);
          return (
            <g key={g.id}>
              <rect
                data-el="region"
                data-id={g.id}
                x={g.x * U}
                y={g.y * U}
                width={g.w * U}
                height={g.h * U}
                rx={14}
                fill={c}
                fillOpacity={0.12}
                stroke={c}
                strokeWidth={sel("region", g.id) ? 6 : 3}
                strokeDasharray="14 10"
              />
              <text x={(g.x + 0.012) * U} y={(g.y + 0.03) * U} fontSize={22} fontWeight={700} fill={c} transform={upright((g.x + g.w / 2) * U, (g.y + g.h / 2) * U)} pointerEvents="none">
                {g.label}
              </text>
              {editing && sel("region", g.id) && (
                <rect data-el="region" data-id={g.id} data-handle="resize" x={(g.x + g.w) * U - 12} y={(g.y + g.h) * U - 12} width={24} height={24} rx={4} fill="var(--color-base-100)" stroke={c} strokeWidth={4} style={{ cursor: "nwse-resize" }} />
              )}
            </g>
          );
        })}

        {/* desenho livre */}
        {showNotes &&
          ph.drawings.map((d) => (
            <polyline
              key={d.id}
              data-el="drawing"
              data-id={d.id}
              points={d.points.map((p) => `${p.x * U},${p.y * U}`).join(" ")}
              fill="none"
              stroke={d.color}
              strokeWidth={sel("drawing", d.id) ? 9 : 6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

        {/* ciclos */}
        {showPaths &&
          ph.cycles.map((c) => {
            const col = robotColor(c.robotId);
            const mx = ((c.a.x + c.b.x) / 2) * U;
            const my = ((c.a.y + c.b.y) / 2) * U;
            const nx = -(c.b.y - c.a.y);
            const ny = c.b.x - c.a.x;
            const len = Math.hypot(nx, ny) || 1;
            const off = 40;
            const ox = (nx / len) * off;
            const oy = (ny / len) * off;
            return (
              <g key={c.id}>
                <path
                  data-el="cycle"
                  data-id={c.id}
                  d={`M ${c.a.x * U} ${c.a.y * U} Q ${mx + ox} ${my + oy} ${c.b.x * U} ${c.b.y * U}`}
                  fill="none"
                  stroke={col}
                  strokeWidth={sel("cycle", c.id) ? 9 : 6}
                  strokeDasharray="4 12"
                  strokeLinecap="round"
                  markerEnd={`url(#arrow-${c.robotId ?? "ink"})`}
                />
                <path
                  data-el="cycle"
                  data-id={c.id}
                  d={`M ${c.b.x * U} ${c.b.y * U} Q ${mx - ox} ${my - oy} ${c.a.x * U} ${c.a.y * U}`}
                  fill="none"
                  stroke={col}
                  strokeWidth={sel("cycle", c.id) ? 9 : 6}
                  strokeDasharray="4 12"
                  strokeLinecap="round"
                  markerEnd={`url(#arrow-${c.robotId ?? "ink"})`}
                />
                <g transform={upright(mx, my)} pointerEvents="none">
                  <rect x={mx - 34} y={my - 18} width={68} height={36} rx={18} fill={col} />
                  <text x={mx} y={my + 1} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={800} fill="#fff">
                    ×{c.reps}
                  </text>
                </g>
                {editing && sel("cycle", c.id) &&
                  (["a", "b"] as const).map((h) => (
                    <circle key={h} data-el="cycle" data-id={c.id} data-handle={h} cx={c[h].x * U} cy={c[h].y * U} r={14} fill="var(--color-base-100)" stroke={col} strokeWidth={5} style={{ cursor: "move" }} />
                  ))}
              </g>
            );
          })}

        {/* trajetórias */}
        {showPaths &&
          ph.paths.map((p) => {
            const col = robotColor(p.robotId);
            const pts = p.points.map((q) => `${q.x * U},${q.y * U}`).join(" ");
            const on = sel("path", p.id);
            return (
              <g key={p.id} opacity={playing ? 0.45 : 1}>
                <polyline points={pts} fill="none" stroke="var(--color-base-100)" strokeWidth={on ? 16 : 13} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
                <polyline
                  data-el="path"
                  data-id={p.id}
                  points={pts}
                  fill="none"
                  stroke={col}
                  strokeWidth={on ? 10 : 7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={`url(#arrow-${p.robotId})`}
                  style={{ cursor: editing ? "pointer" : undefined }}
                />
                {/* setas no meio de cada trecho */}
                {p.points.slice(1).map((b, i) => {
                  const a = p.points[i];
                  if (dist(a, b) < 0.06) return null;
                  const mx = ((a.x + b.x) / 2) * U;
                  const my = ((a.y + b.y) / 2) * U;
                  const ang = deg(Math.atan2(b.y - a.y, b.x - a.x));
                  return <path key={i} d="M -9 -8 L 7 0 L -9 8 z" fill={col} transform={`translate(${mx} ${my}) rotate(${ang})`} pointerEvents="none" />;
                })}
                {editing &&
                  on &&
                  p.points.map((q, i) => (
                    <circle key={i} data-el="path" data-id={p.id} data-handle={`pt${i}`} cx={q.x * U} cy={q.y * U} r={i === 0 ? 9 : 12} fill="var(--color-base-100)" stroke={col} strokeWidth={5} style={{ cursor: "move" }} />
                  ))}
              </g>
            );
          })}

        {/* cruzamentos (só desenho) */}
        {showPaths &&
          !playing &&
          crossings.map((c, i) => (
            <g key={i} transform={`translate(${c.at.x * U} ${c.at.y * U})`} pointerEvents="none">
              <circle r={16} fill="var(--color-base-100)" stroke="var(--color-base-content)" strokeOpacity={0.6} strokeWidth={4} />
              <path d="M -6 -6 L 6 6 M 6 -6 L -6 6" stroke="var(--color-base-content)" strokeOpacity={0.7} strokeWidth={4} strokeLinecap="round" />
            </g>
          ))}

        {/* objetivos */}
        {ph.objectives.map((o) => {
          const col = robotColor(o.robotId);
          const x = o.pos.x * U;
          const y = o.pos.y * U;
          const size = o.priority === 1 ? 24 : o.priority === 2 ? 20 : 16;
          return (
            <g key={o.id} data-el="objective" data-id={o.id} style={{ cursor: editing ? "move" : undefined }}>
              <circle cx={x} cy={y} r={size + 8} fill="transparent" />
              <circle cx={x} cy={y} r={size} fill="var(--color-base-100)" stroke={col} strokeWidth={sel("objective", o.id) ? 8 : 5} />
              <circle cx={x} cy={y} r={size * 0.5} fill={col} />
              <g transform={upright(x, y)}>
                <text x={x} y={y - size - 12} textAnchor="middle" fontSize={21} fontWeight={800} fill="var(--color-base-content)" paintOrder="stroke" stroke="var(--color-base-100)" strokeWidth={6} pointerEvents="none">
                  {o.priority}· {o.label}
                </text>
              </g>
            </g>
          );
        })}

        {/* robôs */}
        {scenario.robots.map((r) => {
          const start = robotPose(r);
          const pose = playing ? poseAt(scenario, phase, r, plan.alliance, playT) : start;
          const hasPath = ph.paths.some((p) => p.robotId === r.id);
          const ghost = !playing && hasPath ? endPose(scenario, phase, r.id, plan.alliance) : null;
          return (
            <g key={r.id}>
              {ghost && <RobotGlyph robot={r} pose={ghost} alliance={robotAlliance(r, plan)} ghost rot={rot} />}
              <RobotGlyph robot={r} pose={pose} alliance={robotAlliance(r, plan)} selected={sel("robot", r.id)} editable={editing && !playing} rot={rot} label={robotLabel(r)} />
            </g>
          );
        })}

        {/* conflitos ao vivo */}
        {activeConflicts.map((c, i) => (
          <g key={i} transform={`translate(${c.at.x * U} ${c.at.y * U})`} pointerEvents="none">
            <circle r={70} fill="#ef4444" fillOpacity={0.15} stroke="#ef4444" strokeWidth={6} className="motion-safe:animate-pulse" />
            <g transform={upright(0, 0)}>
              <path d="M 0 -26 L 24 16 L -24 16 z" fill="#ef4444" stroke="#fff" strokeWidth={3} />
              <text y={10} textAnchor="middle" fontSize={24} fontWeight={900} fill="#fff">
                !
              </text>
            </g>
          </g>
        ))}

        {/* anotações */}
        {showNotes &&
          ph.notes.map((n) => {
            const x = n.pos.x * U;
            const y = n.pos.y * U;
            const lines = wrap(n.text, 22).slice(0, 4);
            const w = Math.max(120, Math.min(300, Math.max(...lines.map((l) => l.length)) * 12 + 28));
            const h = lines.length * 26 + 18;
            return (
              <g key={n.id} data-el="note" data-id={n.id} transform={upright(x, y)} style={{ cursor: editing ? "move" : undefined }}>
                <rect x={x} y={y} width={w} height={h} rx={8} fill="#fef08a" stroke={sel("note", n.id) ? "var(--color-primary)" : "#ca8a04"} strokeWidth={sel("note", n.id) ? 6 : 3} />
                <path d={`M ${x} ${y + 10} L ${x - 14} ${y - 6} L ${x + 14} ${y}`} fill="#fef08a" stroke="#ca8a04" strokeWidth={3} />
                {lines.map((l, i) => (
                  <text key={i} x={x + 14} y={y + 32 + i * 26} fontSize={21} fontWeight={600} fill="#422006" pointerEvents="none">
                    {l}
                  </text>
                ))}
              </g>
            );
          })}

        {/* gesto em andamento */}
        {preview?.type === "stroke" && (
          <polyline
            points={preview.points.map((p) => `${p.x * U},${p.y * U}`).join(" ")}
            fill="none"
            stroke={preview.tool === "path" ? robotColor(preview.robotId) : inkColor}
            strokeWidth={preview.tool === "path" ? 7 : 6}
            strokeDasharray={preview.tool === "path" ? "12 8" : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}
        {preview?.type === "box" && preview.tool === "region" && (
          <rect
            x={Math.min(preview.a.x, preview.b.x) * U}
            y={Math.min(preview.a.y, preview.b.y) * U}
            width={Math.abs(preview.a.x - preview.b.x) * U}
            height={Math.abs(preview.a.y - preview.b.y) * U}
            fill="var(--color-primary)"
            fillOpacity={0.08}
            stroke="var(--color-primary)"
            strokeWidth={3}
            strokeDasharray="12 8"
            pointerEvents="none"
          />
        )}
        {preview?.type === "box" && preview.tool === "cycle" && (
          <line x1={preview.a.x * U} y1={preview.a.y * U} x2={preview.b.x * U} y2={preview.b.y * U} stroke="var(--color-primary)" strokeWidth={6} strokeDasharray="4 12" strokeLinecap="round" markerEnd="url(#arrow-ink)" pointerEvents="none" />
        )}
      </g>
    </svg>
  );
});

export default Arena;

/* ------------------------------------------------------------------ */

function RobotGlyph({
  robot,
  pose,
  alliance,
  selected,
  editable,
  ghost,
  rot,
  label,
}: {
  robot: RobotEl;
  pose: Pose;
  alliance: "red" | "blue";
  selected?: boolean;
  editable?: boolean;
  ghost?: boolean;
  rot: number;
  label?: string;
}) {
  const w = (robot.w / FIELD_INCHES) * U;
  const h = (robot.h / FIELD_INCHES) * U;
  const x = pose.x * U;
  const y = pose.y * U;
  const body = ALLIANCE_HEX[alliance];
  if (ghost) {
    return (
      <g transform={`translate(${x} ${y}) rotate(${pose.theta})`} pointerEvents="none" opacity={0.55}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill="none" stroke={robot.color} strokeWidth={4} strokeDasharray="10 8" />
        <path d={`M ${w / 2 - 6} 0 L ${w / 2 - 26} -14 L ${w / 2 - 26} 14 z`} fill={robot.color} />
      </g>
    );
  }
  return (
    <g data-el="robot" data-id={robot.id} style={{ cursor: editable ? "grab" : undefined }}>
      <g transform={`translate(${x} ${y}) rotate(${pose.theta})`}>
        {selected && <rect x={-w / 2 - 10} y={-h / 2 - 10} width={w + 20} height={h + 20} rx={16} fill="none" stroke="var(--color-primary)" strokeWidth={5} strokeDasharray="10 6" />}
        {/* chassi */}
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill={body} stroke="#111" strokeWidth={4} opacity={robot.side === "opponent" ? 0.75 : 1} />
        {/* rodas */}
        {[-1, 1].map((sx) =>
          [-1, 1].map((sy) => <rect key={`${sx}${sy}`} x={sx * (w / 2) - (sx > 0 ? 18 : 0) - 0} y={sy * (h / 2) - (sy > 0 ? 8 : 0)} width={18} height={8} rx={2} fill="#111" opacity={0.8} />),
        )}
        {/* faixa traseira (cor secundária) */}
        <rect x={-w / 2 + 6} y={-h / 2 + 6} width={14} height={h - 12} rx={4} fill={robot.color} stroke="#111" strokeWidth={2} />
        {/* frente */}
        <rect x={w / 2 - 10} y={-h / 2 + 4} width={6} height={h - 8} rx={3} fill="#fff" opacity={0.85} />
        <path d={`M ${w / 2 - 14} 0 L ${w / 2 - 38} -18 L ${w / 2 - 38} 18 z`} fill="#fff" stroke="#111" strokeWidth={2} />
        {editable && selected && (
          <>
            <line x1={w / 2} y1={0} x2={w / 2 + 34} y2={0} stroke="var(--color-primary)" strokeWidth={4} />
            <circle data-el="robot" data-id={robot.id} data-handle="rotate" cx={w / 2 + 46} cy={0} r={13} fill="var(--color-base-100)" stroke="var(--color-primary)" strokeWidth={5} style={{ cursor: "alias" }} />
          </>
        )}
      </g>
      {label && (
        <g transform={rot ? `rotate(180 ${x} ${y})` : undefined} pointerEvents="none">
          <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 5 ? 20 : 24} fontWeight={900} fill="#fff" paintOrder="stroke" stroke="#111" strokeWidth={5}>
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function insertPoint(points: Vec[], p: Vec): Vec[] {
  let best = 1;
  let bestD = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1e-9;
    const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2, 0, 1);
    const d = dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return [...points.slice(0, best), clampVec(p), ...points.slice(best)];
}
