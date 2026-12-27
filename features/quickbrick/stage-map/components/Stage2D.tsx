"use client";

import { RobotTop } from "@/features/quickbrick/shared/components/stage/RobotArt";
import { useMemo, useRef, useState } from "react";
import { SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { ObjectTop, PieceTop, pathD, PlanFloor, smoothD } from "@/features/quickbrick/shared/components/stage/PlanArt";
import { castPiece, type CastPiece } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import type { Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { dist, headingOf, normAngle, polylineLength } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { simplify } from "@/features/quickbrick/stage-map/lib/stage";
import { computeHeatmap } from "@/features/quickbrick/stage-map/lib/analytics";
import { ALERT_RANK } from "@/features/quickbrick/stage-map/lib/collision";
import { evaluateScene } from "@/features/quickbrick/stage-map/lib/evaluate";
import { sampleTrack, segmentPolyline, trackPath } from "@/features/quickbrick/stage-map/lib/interp";
import { newKeyframe, pieceSources } from "@/features/quickbrick/stage-map/lib/model";
import type { Keyframe, Participant } from "@/features/quickbrick/stage-map/lib/show-types";
import { useLocalTime, useStore } from "@/features/quickbrick/stage-map/hooks/store";

export type ChoreoTool = "select" | "waypoint" | "draw" | "measure";

const M = 300;

type Gesture =
  | { kind: "actor"; pid: string; dx: number; dy: number; started: boolean }
  | { kind: "rotate"; pid: string }
  | { kind: "kf"; pid: string; kid: string }
  | { kind: "ctrl"; pid: string; kid: string; which: "c1" | "c2" | "bulge" }
  | { kind: "draw"; pid: string; pts: Vec2[] }
  | { kind: "measure"; a: Vec2 };

/** Robô genérico visto de cima: cada modelo se reconhece pelas rodas, pela garra, pelo braço ou pelos sensores. */
function RobotModelTop({ model, w, d, color }: { model: string; w: number; d: number; color: string }) {
  const dark = "#1f2937";
  const light = "#e2e8f0";
  const wheel = (x: number, y: number, len: number, turn = 0) => <rect key={`${x}|${y}`} x={x - w * 0.06} y={y - len / 2} width={w * 0.12} height={len} rx={w * 0.03} fill={dark} transform={turn ? `rotate(${turn} ${x} ${y})` : undefined} />;
  const four = (k: number, len: number, turn = 0) => [-1, 1].flatMap((x) => [-1, 1].map((y) => wheel(x * w * 0.46, y * d * k, len, x * y * turn)));
  const eyes = (y: number) => [-1, 1].map((k) => <circle key={k} cx={k * w * 0.14} cy={y} r={w * 0.05} fill="#67e8f9" />);
  const shell = (x: number, y: number) => <rect x={-w * x} y={-d * y} width={w * x * 2} height={d * y * 2} rx={Math.min(w, d) * 0.12} fill={color} stroke={dark} strokeWidth="6" />;
  if (model === "humanoid")
    return (
      <>
        {[-1, 1].map((k) => <rect key={k} x={k * w * 0.42 - w * 0.08} y={-d * 0.2} width={w * 0.16} height={d * 0.7} rx={w * 0.08} fill={dark} />)}
        {shell(0.36, 0.4)}
        <rect x={-w * 0.2} y={-d * 0.25} width={w * 0.4} height={d * 0.62} rx={w * 0.06} fill={light} stroke={dark} strokeWidth="5" />
        {eyes(d * 0.24)}
      </>
    );
  if (model === "arm")
    return (
      <>
        <circle r={w / 2} fill={dark} />
        <circle r={w * 0.32} fill={color} />
        <path d={`M0 0V${d * 0.62}M${-w * 0.14} ${d * 0.8}L0 ${d * 0.62}L${w * 0.14} ${d * 0.8}`} fill="none" stroke={light} strokeWidth={w * 0.13} strokeLinecap="round" strokeLinejoin="round" />
        <circle r={w * 0.12} fill={dark} />
      </>
    );
  if (model === "static")
    return (
      <>
        {shell(0.46, 0.46)}
        <circle r={w * 0.3} fill={light} stroke={dark} strokeWidth="5" />
        {eyes(d * 0.16)}
      </>
    );
  if (model === "omni")
    return (
      <>
        {four(0.44, d * 0.24, -45)}
        <circle r={Math.min(w, d) * 0.42} fill={color} stroke={dark} strokeWidth="6" />
        {eyes(d * 0.26)}
      </>
    );
  return (
    <>
      {model === "four-wheel" || model === "claw" ? four(0.28, d * 0.28) : [-1, 1].map((k) => wheel(k * w * 0.46, 0, d * 0.42))}
      {shell(0.38, model === "claw" ? 0.36 : 0.44)}
      {model === "claw" && <path d={`M${-w * 0.12} ${d * 0.36}L${-w * 0.24} ${d * 0.5}L${-w * 0.12} ${d * 0.66}M${w * 0.12} ${d * 0.36}L${w * 0.24} ${d * 0.5}L${w * 0.12} ${d * 0.66}`} fill="none" stroke={dark} strokeWidth={w * 0.07} strokeLinecap="round" strokeLinejoin="round" />}
      {model === "line" && [-2, -1, 0, 1, 2].map((k) => <rect key={k} x={k * w * 0.16 - w * 0.05} y={d * 0.4} width={w * 0.1} height={d * 0.1} fill={k ? dark : "#ef4444"} />)}
      {eyes(d * 0.24)}
    </>
  );
}

/** forma do participante vista de cima (mm) */
export function ParticipantTop({ p, x, y, angle, scale = 1, opacity = 1, selected, alert, ghost, labels = true, piece }: { piece?: CastPiece | null; p: Participant; x: number; y: number; angle: number; scale?: number; opacity?: number; selected?: boolean; alert?: boolean; ghost?: boolean; labels?: boolean }) {
  const own = p.kind === "object" || p.kind.startsWith("set") ? castPiece(p.kind, piece) : null;
  const w = p.w * scale;
  const d = p.d * scale;
  const stroke = alert ? "#ef4444" : selected ? "#0ea5e9" : "#0f172a";
  const sw = alert || selected ? 18 : 8;
  const fill = ghost ? "none" : p.color;
  const dash = ghost ? "25 20" : undefined;
  return (
    <g opacity={ghost ? 0.5 * opacity : opacity}>
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        {p.kind === "actor" ? (
          <>
            <ellipse rx={w / 2} ry={d / 2} fill={fill} stroke={ghost ? p.color : stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!ghost && <circle r={Math.min(w, d) * 0.3} fill="#e0ac84" stroke="#0f172a" strokeWidth="6" />}
            {!ghost && <path d={`M${-Math.min(w, d) * 0.3} 0a${Math.min(w, d) * 0.3} ${Math.min(w, d) * 0.3} 0 0 1 ${Math.min(w, d) * 0.6} 0Z`} fill="#3b2417" />}
            {!ghost && p.avatar === "dancer" && <ellipse rx={w * 0.46} ry={d * 0.62} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray="22 14" />}
            {!ghost && p.avatar === "narrator" && <path d={`M${w * 0.16} ${d * 0.3}v${d * 0.3}`} stroke="#334155" strokeWidth="22" strokeLinecap="round" />}
            {!ghost && p.avatar === "operator" && <rect x={-w * 0.25} y={d * 0.4} width={w * 0.5} height={d * 0.5} rx="10" fill="#334155" />}
            <path d={`M${-w * 0.08} ${d * 0.32}L0 ${d * 0.5 + 25}L${w * 0.08} ${d * 0.32}Z`} fill={ghost ? p.color : "#0f172a"} />
          </>
        ) : p.kind === "zone" ? (
          <rect x={-w / 2} y={-d / 2} width={w} height={d} fill={`${p.color}22`} stroke={p.color} strokeWidth="10" strokeDasharray="40 25" />
        ) : p.robot && !ghost && (p.kind === "robot-mobile" || p.kind === "robot-static") ? (
          <>
            {/* área de colisão, para clicar e ver alertas */}
            <rect x={-w / 2} y={-d / 2} width={w} height={d} rx="12" fill={`${p.color}1a`} stroke={alert || selected ? stroke : "transparent"} strokeWidth={sw} />
            <g transform={`scale(${scale})`}>
              <RobotTop robot={p.robot} />
            </g>
          </>
        ) : (
          <>
            {!ghost && p.kind.startsWith("robot") && <RobotModelTop model={p.robotModel} w={w} d={d} color={p.color} />}
            {own && !ghost && <PieceTop id={own.id ?? "cast"} kind={own.kind} w={w} d={d} h={p.h * scale} thickness={own.thickness} color={p.color} material={own.material} texture={own.texture} />}
            <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={p.robotModel === "omni" && p.kind.startsWith("robot") ? Math.min(w, d) / 2 : Math.min(w, d) * 0.15} fill={own || (!ghost && p.kind.startsWith("robot")) ? "transparent" : fill} stroke={ghost ? p.color : stroke} strokeWidth={sw} strokeDasharray={dash ?? (p.kind === "object" || p.kind.startsWith("set") ? "30 15" : undefined)} />
            {(ghost || !p.kind.startsWith("robot")) && <path d={`M${-w * 0.22} ${d * 0.1}L0 ${d * 0.42}L${w * 0.22} ${d * 0.1}Z`} fill={ghost ? p.color : "#ffffff"} opacity=".9" />}
          </>
        )}
      </g>
      {labels && !ghost && (
        <text x={x} y={y + Math.max(w, d) / 2 + 80} textAnchor="middle" fontSize="65" fontWeight="700" fill="#f8fafc" stroke="#0f172a" strokeWidth="16" paintOrder="stroke" pointerEvents="none">
          {p.code} · {p.name}
        </text>
      )}
    </g>
  );
}

export default function Stage2D({ tool, svgRef, sceneOverride, timeOverride, interactive = true }: { tool: ChoreoTool; svgRef?: React.RefObject<SVGSVGElement | null>; sceneOverride?: number; timeOverride?: number; interactive?: boolean }) {
  const st = useStore();
  const { doc, docRef, view, selection, select, setSelection, patchKeyframes, checkpoint, alerts } = st;
  const sceneIndex = sceneOverride ?? st.sceneIndex;
  const clockLocal = useLocalTime();
  const local = timeOverride ?? clockLocal;
  const scene = doc.scenes[sceneIndex];
  const spec = doc.stage.snapshot;
  const pieces = useMemo(() => new Map(pieceSources(spec.objects)), [spec.objects]);
  const W = spec.stage.width;
  const D = spec.stage.depth;
  const ownRef = useRef<SVGSVGElement | null>(null);
  const ref = svgRef ?? ownRef;
  const gesture = useRef<Gesture | null>(null);
  const [draft, setDraft] = useState<{ kind: "draw"; pts: Vec2[] } | { kind: "measure"; a: Vec2; b: Vec2 } | null>(null);

  const selP = selection.find((s) => s.kind === "participant")?.id ?? (selection.find((s) => s.kind === "keyframe")?.owner || null);
  const selK = new Set(selection.filter((s) => s.kind === "keyframe").map((s) => s.id));
  const state = useMemo(() => evaluateScene(doc, sceneIndex, local), [doc, sceneIndex, local]);
  const hidden = useMemo(() => new Set(doc.participants.map((p) => p.sourceObjectId).filter(Boolean)), [doc.participants]);
  const heat = useMemo(() => (view.heatmap ? computeHeatmap(doc) : null), [view.heatmap, doc]);
  const sceneAlerts = alerts.filter((a) => a.sceneId === scene.id && a.cls !== "interaction" && a.cls !== "motion");
  const alertNow = new Set(sceneAlerts.filter((a) => local >= a.t0 - 0.2 && local <= a.t1 + 0.2 && ALERT_RANK[a.cls] <= 4).flatMap((a) => a.participants));

  const snap = (v: number, e?: { altKey: boolean }) => (view.snapSpace && !e?.altKey ? Math.round(v / 50) * 50 : Math.round(v));
  const tSnap = (t: number) => (view.snapTime ? Math.round(t * 10) / 10 : Math.round(t * 1000) / 1000);

  function pt(e: { clientX: number; clientY: number }): Vec2 {
    const svg = ref.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const r = p.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }
  const capture = (e: React.PointerEvent) => ref.current?.setPointerCapture(e.pointerId);
  const locked = (pid: string) => !!st.laneState[pid]?.locked;

  /** grava a pose no instante atual (cria keyframe se precisar) */
  function setPoseAtNow(pid: string, patch: Partial<Keyframe>, mode: "live" | "commit" = "live") {
    const t = tSnap(local);
    patchKeyframes(
      sceneIndex,
      pid,
      (kfs) => {
        const i = kfs.findIndex((k) => Math.abs(k.t - t) < 0.051);
        if (i >= 0) return kfs.map((k, j) => (j === i ? { ...k, ...patch } : k));
        if (!view.autoKey && kfs.length) return kfs;
        const cur = sampleTrack(kfs, t);
        const base = newKeyframe(t, cur?.x ?? W / 2, cur?.y ?? D / 2, cur?.angle ?? 0, { visible: cur ? cur.visible : true });
        return [...kfs, { ...base, ...patch, t }];
      },
      mode,
    );
  }

  function onBgDown(e: React.PointerEvent) {
    if (e.button !== 0 || !interactive) return;
    const p = pt(e);
    if (tool === "measure") {
      gesture.current = { kind: "measure", a: p };
      setDraft({ kind: "measure", a: p, b: p });
      capture(e);
      return;
    }
    if (!selP || locked(selP)) {
      if (tool === "select") setSelection([]);
      return;
    }
    const part = doc.participants.find((x) => x.id === selP)!;
    if (tool === "waypoint") {
      const kfs = scene.tracks[selP]?.keyframes ?? [];
      const q = { x: snap(p.x, e), y: snap(p.y, e) };
      const last = kfs[kfs.length - 1];
      const speed = Math.max(50, (part.motion.maxSpeed || 500) * 0.6);
      const t = last ? tSnap(Math.max(last.t + dist(last, q) / speed, local > last.t ? local : 0)) : tSnap(local);
      const angle = last && (part.motion.mode === "differential" || part.motion.mode === "line") ? headingOf(q.x - last.x, q.y - last.y) : (last?.angle ?? 0);
      const k = newKeyframe(Math.min(t, scene.duration), q.x, q.y, angle, { interp: last?.interp ?? "smooth" });
      patchKeyframes(sceneIndex, selP, (ks) => [...ks, k]);
      select({ kind: "keyframe", id: k.id, owner: selP });
      st.seekLocal(sceneIndex, k.t);
      return;
    }
    if (tool === "draw") {
      gesture.current = { kind: "draw", pid: selP, pts: [p] };
      setDraft({ kind: "draw", pts: [p] });
      capture(e);
      return;
    }
    setSelection([]);
  }

  function onActorDown(e: React.PointerEvent, pid: string, x: number, y: number) {
    if (e.button !== 0 || !interactive) return;
    e.stopPropagation();
    select({ kind: "participant", id: pid }, e.shiftKey);
    if (tool !== "select" || locked(pid) || st.clock.isPlaying) return;
    const p = pt(e);
    gesture.current = { kind: "actor", pid, dx: p.x - x, dy: p.y - y, started: false };
    capture(e);
  }

  function onMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g) return;
    const p = pt(e);
    if (g.kind === "actor") {
      if (!g.started) {
        checkpoint();
        g.started = true;
      }
      setPoseAtNow(g.pid, { x: snap(p.x - g.dx, e), y: snap(p.y - g.dy, e) });
    } else if (g.kind === "rotate") {
      const s = state.actors.find((a) => a.p.id === g.pid)?.s;
      if (!s) return;
      let a = (Math.atan2(-(p.x - s.x), p.y - s.y) * 180) / Math.PI;
      a = e.shiftKey ? Math.round(a) : Math.round(a / 15) * 15;
      setPoseAtNow(g.pid, { angle: normAngle(a) });
    } else if (g.kind === "kf") {
      patchKeyframes(sceneIndex, g.pid, (kfs) => kfs.map((k) => (k.id === g.kid ? { ...k, x: snap(p.x, e), y: snap(p.y, e) } : k)), "live");
    } else if (g.kind === "ctrl") {
      patchKeyframes(
        sceneIndex,
        g.pid,
        (kfs) =>
          kfs.map((k, i) => {
            if (k.id !== g.kid) return k;
            if (g.which === "bulge" && k.curve.kind === "arc") {
              const b = kfs[i + 1];
              const L = dist(k, b) || 1;
              const nx = -(b.y - k.y) / L;
              const ny = (b.x - k.x) / L;
              const mx = (k.x + b.x) / 2;
              const my = (k.y + b.y) / 2;
              return { ...k, curve: { kind: "arc", bulge: Math.round((p.x - mx) * nx + (p.y - my) * ny) } };
            }
            if (k.curve.kind === "bezier" && g.which !== "bulge") return { ...k, curve: { ...k.curve, [g.which]: { x: Math.round(p.x), y: Math.round(p.y) } } };
            return k;
          }),
        "live",
      );
    } else if (g.kind === "draw") {
      const last = g.pts[g.pts.length - 1];
      if (dist(last, p) < 15) return;
      g.pts.push(p);
      setDraft({ kind: "draw", pts: [...g.pts] });
    } else if (g.kind === "measure") setDraft({ kind: "measure", a: g.a, b: p });
  }

  function onUp() {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.kind === "draw" && g.pts.length > 2) {
      const part = doc.participants.find((x) => x.id === g.pid)!;
      const pts = simplify(g.pts, 12).map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) }));
      const kfs = scene.tracks[g.pid]?.keyframes ?? [];
      const t0 = tSnap(local);
      const cur = sampleTrack(kfs, t0);
      const start = cur ? { x: cur.x, y: cur.y } : pts[0];
      const path = [start, ...pts];
      const len = polylineLength(path);
      const speed = Math.max(50, (part.motion.maxSpeed || 500) * 0.6);
      const t1 = Math.min(scene.duration, tSnap(t0 + len / speed));
      const end = path[path.length - 1];
      const before = kfs.filter((k) => k.t < t0 - 0.05);
      const after = kfs.filter((k) => k.t > t1 + 0.05);
      const facingPath = part.motion.mode !== "omni" && part.kind !== "set-mobile" && part.kind !== "object";
      const k0 = newKeyframe(t0, start.x, start.y, cur?.angle ?? 0, { interp: "path", facing: facingPath ? "path" : "keyframe", curve: { kind: "free", points: path.slice(1, -1) } });
      const lastDir = path.length > 1 ? headingOf(end.x - path[path.length - 2].x, end.y - path[path.length - 2].y) : (cur?.angle ?? 0);
      const k1 = newKeyframe(t1, end.x, end.y, facingPath ? lastDir : (cur?.angle ?? 0), { interp: "smooth" });
      patchKeyframes(sceneIndex, g.pid, () => [...before, k0, k1, ...after]);
      select({ kind: "keyframe", id: k1.id, owner: g.pid });
    } else if (g.kind === "actor" && g.started) {
      // nada: já gravado ao vivo (o checkpoint foi feito no início)
    }
    if (g.kind !== "measure") setDraft(null);
  }


  function startCtrl(e: React.PointerEvent, kid: string, which: "c1" | "c2" | "bulge") {
    if (!selP) return;
    e.stopPropagation();
    checkpoint();
    gesture.current = { kind: "ctrl", pid: selP, kid, which };
    capture(e);
  }

  const prevKf = (kfs: Keyframe[]) => [...kfs].reverse().find((k) => k.t < local - 0.01);
  const nextKf = (kfs: Keyframe[]) => kfs.find((k) => k.t > local + 0.01);

  return (
    <svg
      ref={ref}
      viewBox={`${-M} ${-M} ${W + 2 * M} ${D + 2 * M}`}
      className={`block h-full w-full touch-none select-none outline-none ${tool === "select" ? "" : "cursor-crosshair"}`}
      role="img"
      aria-label={`Palco 2D da cena ${scene.title}`}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <SvgDefs />
      <rect x={-M} y={-M} width={W + 2 * M} height={D + 2 * M} fill="transparent" onPointerDown={onBgDown} />
      <text x={W / 2} y={D + 190} textAnchor="middle" fontSize="80" fontWeight="700" fill="#334155" letterSpacing="20" pointerEvents="none">
        FRENTE · PLATEIA ▼
      </text>
      <g className="no-export" pointerEvents="none" fontSize="55" fill="#475569">
        {Array.from({ length: Math.floor(W / 300) + 1 }, (_, i) => (
          <text key={i} x={i * 300} y={-60} textAnchor="middle">
            {(i * 0.3).toFixed(1)}
          </text>
        ))}
        {Array.from({ length: Math.floor(D / 300) + 1 }, (_, i) => (
          <text key={i} x={-60} y={i * 300 + 18} textAnchor="end">
            {(i * 0.3).toFixed(1)}
          </text>
        ))}
      </g>
      <g onPointerDown={onBgDown}>
        <PlanFloor spec={spec} options={{ grid: view.grid }} />
        {spec.objects
          .filter((o) => o.visible && !o.kind.startsWith("zone-") && !hidden.has(o.id))
          .map((o) => (
            <g key={o.id} opacity={0.85}>
              <ObjectTop o={o} label={view.labels} />
            </g>
          ))}
      </g>

      {heat && heat.max > 0 && (
        <g pointerEvents="none" className="no-export">
          {heat.values.map((v, i) =>
            v > 0 ? <rect key={i} x={(i % heat.cols) * heat.cell} y={Math.floor(i / heat.cols) * heat.cell} width={heat.cell} height={heat.cell} fill={`hsl(${Math.round(240 - (v / heat.max) * 240)} 90% 50%)`} opacity={0.15 + (v / heat.max) * 0.45} /> : null,
          )}
        </g>
      )}

      {/* trajetórias */}
      {view.trajectories &&
        doc.participants.map((p) => {
          const kfs = scene.tracks[p.id]?.keyframes;
          if (!kfs || kfs.length < 2 || st.laneState[p.id]?.hidden) return null;
          const sel = p.id === selP;
          return (
            <g key={p.id} pointerEvents="none" opacity={selP && !sel ? 0.35 : 0.95}>
              <path d={pathD(trackPath(kfs))} fill="none" stroke={p.color} strokeWidth={sel ? 16 : 10} strokeDasharray="40 25" strokeLinecap="round" />
              {kfs.map((k, i) => (
                <g key={k.id}>
                  <circle cx={k.x} cy={k.y} r={k.stop ? 34 : 26} fill={k.visible ? "#fff" : "#cbd5e1"} stroke={p.color} strokeWidth="8" />
                  <text x={k.x} y={k.y + 14} textAnchor="middle" fontSize="38" fontWeight="800" fill={p.color}>
                    {i + 1}
                  </text>
                </g>
              ))}
            </g>
          );
        })}

      {/* alças de keyframes do participante selecionado */}
      {interactive && selP && !locked(selP) && tool === "select" && (
        <g className="no-export">
          {(scene.tracks[selP]?.keyframes ?? []).map((k, i, kfs) => {
            const next = kfs[i + 1];
            const isSelK = selK.has(k.id);
            const arcPts = next && k.curve.kind === "arc" ? segmentPolyline(kfs, i) : null;
            const arcMid = arcPts ? arcPts[Math.floor(arcPts.length / 2)] : null;
            return (
              <g key={k.id}>
                {next && k.curve.kind === "bezier" && (
                  <>
                    <line x1={k.x} y1={k.y} x2={k.curve.c1.x} y2={k.curve.c1.y} stroke="#64748b" strokeWidth="6" />
                    <line x1={next.x} y1={next.y} x2={k.curve.c2.x} y2={k.curve.c2.y} stroke="#64748b" strokeWidth="6" />
                    {(["c1", "c2"] as const).map((w) => (
                      <rect
                        key={w}
                        x={(k.curve as { c1: Vec2; c2: Vec2 })[w].x - 22}
                        y={(k.curve as { c1: Vec2; c2: Vec2 })[w].y - 22}
                        width="44"
                        height="44"
                        fill="#f8fafc"
                        stroke="#475569"
                        strokeWidth="8"
                        style={{ cursor: "move" }}
                        onPointerDown={(e) => startCtrl(e, k.id, w)}
                      />
                    ))}
                  </>
                )}
                {arcMid && (
                  <rect
                    x={arcMid.x - 22}
                    y={arcMid.y - 22}
                    width="44"
                    height="44"
                    transform={`rotate(45 ${arcMid.x} ${arcMid.y})`}
                    fill="#f8fafc"
                    stroke="#475569"
                    strokeWidth="8"
                    style={{ cursor: "move" }}
                    onPointerDown={(e) => startCtrl(e, k.id, "bulge")}
                  />
                )}
                <circle
                  cx={k.x}
                  cy={k.y}
                  r={isSelK ? 46 : 38}
                  fill={isSelK ? "#0ea5e9" : "transparent"}
                  fillOpacity={isSelK ? 0.35 : 1}
                  stroke="#0ea5e9"
                  strokeWidth={isSelK ? 12 : 6}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    select({ kind: "keyframe", id: k.id, owner: selP }, e.shiftKey);
                    st.seekLocal(sceneIndex, k.t);
                    checkpoint();
                    gesture.current = { kind: "kf", pid: selP, kid: k.id };
                    capture(e);
                  }}
                >
                  <title>
                    Keyframe {i + 1} · {k.t.toFixed(2)} s
                  </title>
                </circle>
              </g>
            );
          })}
        </g>
      )}

      {/* papel-cebola */}
      {view.onion && (
        <g pointerEvents="none" className="no-export">
          {doc.participants.map((p) => {
            const kfs = scene.tracks[p.id]?.keyframes;
            if (!kfs?.length) return null;
            const ghosts: { k: string; s: { x: number; y: number; angle: number }; a: number }[] = [];
            for (const dt of [-1.5, -1, -0.5, 0.5, 1, 1.5]) {
              const s = sampleTrack(kfs, local + dt);
              if (s && s.visible && local + dt >= 0 && local + dt <= scene.duration) ghosts.push({ k: String(dt), s, a: 1 - Math.abs(dt) / 2 });
            }
            const pk = prevKf(kfs);
            const nk = nextKf(kfs);
            return (
              <g key={p.id}>
                {ghosts.map((g) => (
                  <ParticipantTop key={g.k} p={p} x={g.s.x} y={g.s.y} angle={g.s.angle} ghost opacity={g.a} labels={false} />
                ))}
                {pk && <ParticipantTop p={p} x={pk.x} y={pk.y} angle={pk.angle} ghost opacity={0.9} labels={false} />}
                {nk && <ParticipantTop p={p} x={nk.x} y={nk.y} angle={nk.angle} ghost opacity={0.6} labels={false} />}
              </g>
            );
          })}
        </g>
      )}

      {/* alertas próximos do instante */}
      {view.alerts &&
        sceneAlerts.map((a) => {
          const near = local >= a.t0 - 0.3 && local <= a.t1 + 0.3;
          return (
            <g key={a.id} pointerEvents="none" opacity={near ? 1 : 0.35} className="no-export">
              <circle cx={a.at.x} cy={a.at.y} r={near ? 90 : 50} fill="none" stroke={a.cls === "collision" ? "#ef4444" : "#f59e0b"} strokeWidth="14" />
              <text x={a.at.x} y={a.at.y + 22} textAnchor="middle" fontSize="70" fontWeight="900" fill={a.cls === "collision" ? "#ef4444" : "#f59e0b"}>
                !
              </text>
            </g>
          );
        })}

      {/* participantes */}
      {state.actors.map(({ p, s }) => {
        if (s.opacity < 0.02 || st.laneState[p.id]?.hidden) return null;
        const sel = p.id === selP;
        return (
          <g key={p.id}>
            {view.collisionShapes && (
              <circle className="no-export" cx={s.x} cy={s.y} r={Math.max(p.w, p.d) / 2 + p.safety + doc.technical.safety / 2} fill="none" stroke="#f43f5e" strokeWidth="6" strokeDasharray="20 15" pointerEvents="none" />
            )}
            <g onPointerDown={(e) => onActorDown(e, p.id, s.x, s.y)} style={{ cursor: interactive && tool === "select" ? "grab" : undefined }}>
              <ParticipantTop p={p} x={s.x} y={s.y} angle={s.angle} piece={pieces.get(p.sourceObjectId ?? "")} scale={s.scale} opacity={s.opacity} selected={sel} alert={alertNow.has(p.id)} labels={view.labels} />
            </g>
            {sel && interactive && tool === "select" && !locked(p.id) && (
              <g className="no-export">
                {(() => {
                  const r = Math.max(p.w, p.d) / 2 + 110;
                  const hx = s.x - Math.sin((s.angle * Math.PI) / 180) * r;
                  const hy = s.y + Math.cos((s.angle * Math.PI) / 180) * r;
                  return (
                    <>
                      <line x1={s.x} y1={s.y} x2={hx} y2={hy} stroke="#0ea5e9" strokeWidth="6" pointerEvents="none" />
                      <circle
                        cx={hx}
                        cy={hy}
                        r="40"
                        fill="#0ea5e9"
                        stroke="#fff"
                        strokeWidth="10"
                        style={{ cursor: "crosshair" }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          checkpoint();
                          gesture.current = { kind: "rotate", pid: p.id };
                          capture(e);
                        }}
                      >
                        <title>Arraste para girar (Shift = livre)</title>
                      </circle>
                    </>
                  );
                })()}
              </g>
            )}
          </g>
        );
      })}

      <g className="no-export" pointerEvents="none">
        {draft?.kind === "draw" && <path d={smoothD(draft.pts)} fill="none" stroke="#0ea5e9" strokeWidth="16" strokeLinecap="round" strokeDasharray="30 15" />}
        {draft?.kind === "measure" && (
          <g>
            <line x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} stroke="#e11d48" strokeWidth="10" />
            <text x={(draft.a.x + draft.b.x) / 2 + 30} y={(draft.a.y + draft.b.y) / 2 - 30} fontSize="80" fontWeight="700" fill="#e11d48" stroke="#fff" strokeWidth="14" paintOrder="stroke">
              {Math.round(dist(draft.a, draft.b))} mm
            </text>
          </g>
        )}
      </g>
      <text x={W} y={D + 90} textAnchor="end" fontSize="55" fill="#64748b" pointerEvents="none">
        {scene.title} · {local.toFixed(1)} s · {W} × {D} mm
      </text>
    </svg>
  );
}
