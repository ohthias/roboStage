"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Magnet,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ACTION_LABEL, ACTION_LANE, fmtTime, newAction, orderedParticipants, sceneStart, showDuration } from "@/features/quickbrick/stage-map/lib/model";
import type { ActionKind, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { insertKeyframeAt } from "@/features/quickbrick/stage-map/lib/choreo";
import { useClock, useStore, type SelItem, type SelKind } from "@/features/quickbrick/stage-map/hooks/store";
import { ToolRange, ToolSelectBox, toolGroup, toolMenuPanel } from "@/components/kit";
import { ToolButton, Segmented } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";

const HEADER = 190;
const LANE_COLORS: Record<string, string> = { mechanical: "#f97316", lighting: "#eab308", sfx: "#8b5cf6", animation: "#ec4899", interaction: "#14b8a6" };

type DragKind = "move" | "start" | "end";
interface DragState {
  kind: DragKind;
  startX: number;
  items: SelItem[];
  orig: ShowDoc;
  moved: boolean;
}

/** aplica deslocamento de tempo aos itens (puro) */
function shiftItems(doc: ShowDoc, items: SelItem[], dt: number, edge: DragKind): ShowDoc {
  const ids = new Map(items.map((i) => [i.id, i]));
  const has = (kind: SelKind, id: string) => ids.get(id)?.kind === kind;
  const clampScene = (si: number, t: number) => Math.max(0, Math.min(doc.scenes[si].duration, t));
  const scenes = doc.scenes.map((s, si) => {
    let changed = false;
    const tracks = { ...s.tracks };
    for (const [pid, tr] of Object.entries(s.tracks)) {
      if (!tr.keyframes.some((k) => has("keyframe", k.id))) continue;
      changed = true;
      tracks[pid] = { keyframes: tr.keyframes.map((k) => (has("keyframe", k.id) ? { ...k, t: clampScene(si, k.t + dt) } : k)).sort((a, b) => a.t - b.t) };
    }
    const actions = s.actions.map((a) => {
      if (!has("action", a.id)) return a;
      changed = true;
      if (edge === "end") return { ...a, duration: Math.max(0.05, a.duration + dt) };
      if (edge === "start") {
        const nt = clampScene(si, Math.min(a.t + a.duration - 0.05, a.t + dt));
        return { ...a, t: nt, duration: a.duration - (nt - a.t) };
      }
      return { ...a, t: clampScene(si, a.t + dt) };
    });
    const lightKeys = s.lightKeys.map((k) => (has("lightKey", k.id) ? ((changed = true), { ...k, t: clampScene(si, k.t + dt) }) : k));
    const cameraCuts = s.cameraCuts.map((k) => (has("camera", k.id) ? ((changed = true), { ...k, t: clampScene(si, k.t + dt) }) : k));
    return changed ? { ...s, tracks, actions, lightKeys, cameraCuts } : s;
  });
  const sceneOf = new Map(doc.scenes.map((s, i) => [s.id, i]));
  return {
    ...doc,
    scenes,
    script: doc.script.map((x) => {
      if (!has("script", x.id)) return x;
      const si = sceneOf.get(x.sceneId) ?? 0;
      if (edge === "end") return { ...x, duration: Math.max(0.1, x.duration + dt) };
      if (edge === "start") {
        const nt = clampScene(si, Math.min(x.t + x.duration - 0.1, x.t + dt));
        return { ...x, t: nt, duration: x.duration - (nt - x.t) };
      }
      return { ...x, t: clampScene(si, x.t + dt) };
    }),
    screen: doc.screen.map((x) => {
      if (!has("screen", x.id)) return x;
      const si = sceneOf.get(x.sceneId) ?? 0;
      if (edge === "end") return { ...x, duration: Math.max(0.1, x.duration + dt) };
      if (edge === "start") {
        const nt = clampScene(si, Math.min(x.t + x.duration - 0.1, x.t + dt));
        const cut = nt - x.t;
        // no vídeo, aparar o começo pula o trecho aparado
        return { ...x, t: nt, duration: x.duration - cut, offset: x.kind === "video" ? Math.max(0, x.offset + cut) : x.offset };
      }
      return { ...x, t: clampScene(si, x.t + dt) };
    }),
    cues: doc.cues.map((c) => (has("cue", c.id) ? { ...c, t: clampScene(sceneOf.get(c.sceneId) ?? 0, c.t + dt) } : c)),
    markers: doc.markers.map((m) => (has("marker", m.id) ? { ...m, t: Math.max(0, m.t + dt) } : m)),
    audio: doc.audio.map((a) => {
      if (!has("audio", a.id)) return a;
      if (edge === "end") return { ...a, duration: Math.max(0.1, Math.min(a.fileDuration - a.offset, a.duration + dt)) };
      if (edge === "start") {
        const d = Math.max(-a.offset, Math.min(a.duration - 0.1, dt));
        return { ...a, start: Math.max(0, a.start + d), offset: a.offset + d, duration: a.duration - d };
      }
      return { ...a, start: Math.max(0, a.start + dt) };
    }),
  };
}

export default function Timeline({ expanded = false }: { expanded?: boolean }) {
  const st = useStore();
  const { doc, sceneIndex, scope, setScope, selection, select, setSelection, clock, view, setView, laneState, setLaneState, live, checkpoint, commit } = st;
  const { t: now, playing, rate } = useClock();
  const [pps, setPps] = useState(40);
  const [loopOn, setLoopOn] = useState(false);
  const [loopRange, setLoopRange] = useState<{ a: number; b: number } | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const [dragOrder, setDragOrder] = useState<string | null>(null);

  const total = showDuration(doc);
  const s0 = sceneStart(doc, sceneIndex);
  const scene = doc.scenes[sceneIndex];
  const range = scope === "scene" ? { a: s0, b: s0 + scene.duration } : { a: 0, b: total };
  const span = Math.max(1, range.b - range.a);
  const width = span * pps;
  const xOf = (globalT: number) => (globalT - range.a) * pps;
  const inScope = (si: number) => scope === "show" || si === sceneIndex;

  // loop
  useEffect(() => {
    clock.setLoop(loopOn);
    if (loopOn && loopRange) clock.setRange(loopRange.a, loopRange.b);
    else if (scope === "show") clock.setRange(0, total);
    else clock.setRange(s0, s0 + scene.duration);
  }, [loopOn, loopRange, clock, scope, total, s0, scene.duration]);

  // segue o cursor durante a reprodução
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const x = xOf(now);
    if (x < el.scrollLeft + 40 || x > el.scrollLeft + el.clientWidth - HEADER - 40) el.scrollLeft = Math.max(0, x - 120);
  });

  /* ------------------------------ snapping ------------------------------ */
  const snapTargets = useMemo(() => {
    const arr: number[] = [];
    doc.scenes.forEach((s, si) => {
      const base = sceneStart(doc, si);
      arr.push(base);
      for (const tr of Object.values(s.tracks)) for (const k of tr.keyframes) arr.push(base + k.t);
      for (const a of s.actions) arr.push(base + a.t, base + a.t + a.duration);
    });
    for (const m of doc.markers) arr.push(m.t);
    for (const c of doc.cues) {
      const si = doc.scenes.findIndex((s) => s.id === c.sceneId);
      if (si >= 0) arr.push(sceneStart(doc, si) + c.t);
    }
    if (doc.technical.bpm > 0) {
      const beat = 60 / doc.technical.bpm;
      for (let t = doc.technical.beatOffset; t <= total; t += beat) if (t >= 0) arr.push(t);
    }
    return arr;
  }, [doc, total]);

  const snapGlobal = (t: number, e?: { altKey: boolean }) => {
    if (!view.snapTime || e?.altKey) return t;
    const tol = 6 / pps;
    let best = t;
    let bd = tol;
    for (const x of snapTargets) {
      const d = Math.abs(x - t);
      if (d < bd) {
        bd = d;
        best = x;
      }
    }
    if (best === t) {
      const step = pps > 120 ? 0.05 : pps > 40 ? 0.1 : 0.5;
      best = Math.round(t / step) * step;
    }
    return best;
  };

  const timeAt = (clientX: number) => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return range.a + (clientX - r.left - HEADER + el.scrollLeft) / pps;
  };

  /* ------------------------------ arrastes ------------------------------ */
  function startDrag(e: React.PointerEvent, item: SelItem, kind: DragKind = "move") {
    e.stopPropagation();
    if (e.button !== 0) return;
    const isSel = selection.some((s) => s.kind === item.kind && s.id === item.id);
    let items = isSel ? selection : [item];
    if (e.shiftKey) {
      items = isSel ? selection.filter((s) => s.id !== item.id) : [...selection, item];
      setSelection(items);
      return;
    }
    if (!isSel) setSelection([item]);
    drag.current = { kind, startX: e.clientX, items: items.filter((i) => !laneState[i.owner ?? ""]?.locked), orig: st.docRef.current, moved: false };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onDragMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    let dt = (e.clientX - d.startX) / pps;
    if (Math.abs(e.clientX - d.startX) < 3 && !d.moved) return;
    if (!d.moved) {
      checkpoint();
      d.moved = true;
    }
    // ímã pelo primeiro item
    const first = d.items[0];
    const t0 = itemGlobalTime(d.orig, first, d.kind);
    if (t0 !== null) dt = snapGlobal(t0 + dt, e) - t0;
    live(shiftItems(d.orig, d.items, dt, d.kind));
  }

  function onDragEnd() {
    drag.current = null;
  }

  /* ------------------------------ ações ------------------------------ */
  function seekFromEvent(e: React.PointerEvent) {
    const t = snapGlobal(timeAt(e.clientX), e);
    if (e.shiftKey) {
      setLoopRange({ a: t, b: t });
      const startT = t;
      const move = (ev: PointerEvent) => setLoopRange({ a: Math.min(startT, timeAt(ev.clientX)), b: Math.max(startT, timeAt(ev.clientX)) });
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        setLoopOn(true);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      return;
    }
    st.seekGlobal(Math.max(range.a, Math.min(range.b, t)));
    const scrub = (ev: PointerEvent) => st.seekGlobal(Math.max(range.a, Math.min(range.b, snapGlobal(timeAt(ev.clientX), ev))));
    const up = () => {
      window.removeEventListener("pointermove", scrub);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", scrub);
    window.addEventListener("pointerup", up);
  }

  function addKeyframe(pid: string, globalT: number) {
    const si = scope === "scene" ? sceneIndex : doc.scenes.findIndex((_, i) => globalT < sceneStart(doc, i) + doc.scenes[i].duration);
    const idx = si < 0 ? doc.scenes.length - 1 : si;
    const local = Math.max(0, Math.min(doc.scenes[idx].duration, globalT - sceneStart(doc, idx)));
    const spec = doc.stage.snapshot;
    const { key } = insertKeyframeAt(doc.scenes[idx].tracks[pid]?.keyframes ?? [], local, { x: spec.stage.width / 2, y: spec.stage.depth / 2 });
    st.patchKeyframes(idx, pid, (kfs) => insertKeyframeAt(kfs, local, { x: spec.stage.width / 2, y: spec.stage.depth / 2 }).kfs.map((k) => (Math.abs(k.t - local) < 1e-3 ? { ...k, id: key.id } : k)));
    select({ kind: "keyframe", id: key.id, owner: pid });
  }

  function addAction(pid: string, kind: ActionKind) {
    const local = Math.max(0, Math.min(scene.duration, now - s0));
    const a = newAction(pid, kind, local);
    st.patchScene(sceneIndex, (s) => ({ ...s, actions: [...s.actions, a] }));
    select({ kind: "action", id: a.id, owner: pid });
  }

  const lane = (key: string) => laneState[key] ?? {};
  const toggleLane = (key: string, field: "hidden" | "locked" | "muted") => setLaneState({ ...laneState, [key]: { ...lane(key), [field]: !lane(key)[field] } });
  const isSel = (id: string) => selection.some((s) => s.id === id);

  const participants = orderedParticipants(doc);
  const groupsById = new Map(doc.groups.map((g) => [g.id, g]));

  // régua
  const tickStep = pps > 150 ? 0.5 : pps > 60 ? 1 : pps > 25 ? 2 : pps > 10 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = Math.ceil(range.a / tickStep) * tickStep; t <= range.b + 1e-6; t += tickStep) ticks.push(t);
  const beat = doc.technical.bpm > 0 ? 60 / doc.technical.bpm : 0;
  const beats: number[] = [];
  if (beat && pps * beat > 8) for (let t = doc.technical.beatOffset; t <= range.b; t += beat) if (t >= range.a) beats.push(t);


  const rowProps = { width, lane, toggleLane };
  const dbl = (fn: (t: number) => void) => (e: React.MouseEvent) => fn(snapGlobal(timeAt(e.clientX), e));

  const clip = (opts: { id: string; kind: SelKind; owner?: string; g0: number; dur: number; color: string; label: string; resizable?: boolean; sub?: React.ReactNode }) => {
    const sel = isSel(opts.id);
    const left = xOf(opts.g0);
    const w = Math.max(6, opts.dur * pps);
    return (
      <div
        key={opts.id}
        className={`absolute top-0.5 flex h-6 cursor-grab items-center overflow-hidden rounded px-1 text-[10px] font-medium text-white shadow-sm ${sel ? "ring-2 ring-info" : ""}`}
        style={{ left, width: w, background: opts.color }}
        onPointerDown={(e) => startDrag(e, { kind: opts.kind, id: opts.id, owner: opts.owner })}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        title={`${opts.label} · ${opts.dur.toFixed(2)} s`}
      >
        {opts.sub}
        <span className="relative truncate">{opts.label}</span>
        {opts.resizable && (
          <>
            <span className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize bg-white/30" onPointerDown={(e) => startDrag(e, { kind: opts.kind, id: opts.id, owner: opts.owner }, "start")} onPointerMove={onDragMove} onPointerUp={onDragEnd} />
            <span className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize bg-white/30" onPointerDown={(e) => startDrag(e, { kind: opts.kind, id: opts.id, owner: opts.owner }, "end")} onPointerMove={onDragMove} onPointerUp={onDragEnd} />
          </>
        )}
      </div>
    );
  };

  const diamond = (opts: { id: string; kind: SelKind; owner?: string; g: number; color: string; title: string; shape?: "diamond" | "circle" | "flag" }) => {
    const sel = isSel(opts.id);
    return (
      <div
        key={opts.id}
        className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 cursor-grab"
        style={{ left: xOf(opts.g) }}
        onPointerDown={(e) => startDrag(e, { kind: opts.kind, id: opts.id, owner: opts.owner })}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        title={opts.title}
      >
        {opts.shape === "flag" ? (
          <div className={`rounded-sm px-1 text-[9px] font-bold text-white ${sel ? "ring-2 ring-info" : ""}`} style={{ background: opts.color }}>
            {opts.title.split(" ")[0]}
          </div>
        ) : (
          <div className={`h-3 w-3 ${opts.shape === "circle" ? "rounded-full" : "rotate-45"} border ${sel ? "scale-125 border-info ring-2 ring-info/50" : "border-black/40"}`} style={{ background: opts.color }} />
        )}
      </div>
    );
  };

  const audioLanes: { id: "music" | "sfx" | "narration"; label: string }[] = [
    { id: "music", label: "Música" },
    { id: "sfx", label: "Efeitos sonoros" },
    { id: "narration", label: "Narração" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-base-100">
      {/* transporte */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-base-300 px-2 py-1">
        <div className={toolGroup}>
          <ToolButton variant="ghost" size="xs" onClick={() => st.seekGlobal(range.a)} title="Início (Home)">
            <SkipBack size={13} />
          </ToolButton>
          <ToolButton variant="ghost" size="xs" onClick={() => st.seekGlobal(Math.max(range.a, now - 1 / doc.technical.fps))} title="Quadro anterior (←)">
            <StepBack size={13} />
          </ToolButton>
          <ToolButton variant="primary" size="xs" className="w-10" onClick={() => clock.toggle()} title="Reproduzir/pausar (Espaço)">
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </ToolButton>
          <ToolButton variant="ghost" size="xs" onClick={() => st.seekGlobal(Math.min(range.b, now + 1 / doc.technical.fps))} title="Próximo quadro (→)">
            <StepForward size={13} />
          </ToolButton>
          <ToolButton variant="ghost" size="xs" onClick={() => st.seekGlobal(range.b)} title="Fim (End)">
            <SkipForward size={13} />
          </ToolButton>
        </div>
        <span className="min-w-28 rounded bg-base-200 px-2 py-0.5 font-mono text-xs tabular-nums" title="Tempo global · tempo na cena">
          {fmtTime(now, 2)} <span className="opacity-75">· {fmtTime(Math.max(0, now - s0), 1)}</span>
        </span>
        <ToolSelectBox className="h-7 text-xs w-20" value={rate} onChange={(e) => clock.setRate(Number(e.target.value))} aria-label="Velocidade de reprodução">
          {[0.25, 0.5, 1, 1.5, 2].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </ToolSelectBox>
        <ToolButton size="xs" active={loopOn} onClick={() => setLoopOn(!loopOn)} title="Loop (Shift + arrastar na régua define a região)">
          <Repeat size={13} /> {loopRange && loopOn ? `${loopRange.a.toFixed(1)}–${loopRange.b.toFixed(1)} s` : "Loop"}
        </ToolButton>
        {loopRange && (
          <ToolButton variant="ghost" size="xs" onClick={() => setLoopRange(null)}>
            Limpar região
          </ToolButton>
        )}
        <Segmented
          size="xs"
          label="Trecho da timeline"
          className="ml-1"
          value={scope}
          onChange={setScope}
          options={[
            { value: "scene", label: "Cena atual" },
            { value: "show", label: "Apresentação completa" },
          ]}
        />
        <div className="flex-1" />
        <ToolButton size="xs" active={view.snapTime} onClick={() => setView({ ...view, snapTime: !view.snapTime })} title="Ímã temporal (keyframes, marcadores, batidas; Alt desliga)">
          <Magnet size={12} />
        </ToolButton>
        <ToolButton size="xs" onClick={() => setPps(Math.max(4, pps / 1.4))} aria-label="Diminuir zoom">
          <ZoomOut size={12} />
        </ToolButton>
        <ToolRange min={4} max={300} value={pps} onChange={(e) => setPps(Number(e.target.value))} className="w-24" aria-label="Zoom da timeline" />
        <ToolButton size="xs" onClick={() => setPps(Math.min(300, pps * 1.4))} aria-label="Aumentar zoom">
          <ZoomIn size={12} />
        </ToolButton>
      </div>

      <div
        ref={scroller}
        className="relative min-h-0 flex-1 overflow-auto"
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setPps(Math.max(4, Math.min(300, pps * (e.deltaY < 0 ? 1.15 : 0.87))));
          }
        }}
      >
        <div className="relative" style={{ width: HEADER + width, minHeight: expanded ? 400 : undefined }}>
          {/* régua */}
          <div className="sticky top-0 z-30 flex" style={{ width: HEADER + width }}>
            <div className="sticky left-0 z-40 flex h-7 shrink-0 items-center border-b border-r border-base-300 bg-base-200 px-2 text-[10px] uppercase tracking-wide opacity-70" style={{ width: HEADER }}>
              {scope === "scene" ? scene.title : "Apresentação"}
            </div>
            <div className="relative h-7 cursor-text border-b border-base-300 bg-base-200" style={{ width }} onPointerDown={seekFromEvent}>
              {loopRange && <div className="absolute inset-y-0 bg-primary/20" style={{ left: xOf(loopRange.a), width: Math.max(2, (loopRange.b - loopRange.a) * pps) }} />}
              {beats.map((b, i) => (
                <div key={`b${i}`} className="absolute bottom-0 h-1.5 w-px bg-secondary/60" style={{ left: xOf(b) }} />
              ))}
              {ticks.map((t) => (
                <div key={t} className="absolute top-0 h-full border-l border-base-content/20 pl-0.5 text-[9px] opacity-70" style={{ left: xOf(t) }}>
                  {fmtTime(scope === "scene" ? t - s0 : t, 0)}
                </div>
              ))}
              {scope === "show" &&
                doc.scenes.map((s, i) => (
                  <div key={s.id} className="absolute top-0 h-full border-l-2 border-primary pl-1 text-[9px] font-bold text-primary" style={{ left: xOf(sceneStart(doc, i)) }}>
                    {i + 1}. {s.title}
                  </div>
                ))}
              {doc.markers.map((m) =>
                m.t >= range.a && m.t <= range.b ? (
                  <div
                    key={m.id}
                    className={`absolute top-0 z-10 h-3 w-2 -translate-x-1/2 cursor-grab ${m.kind === "beat" ? "bg-secondary" : m.kind === "section" ? "bg-success" : "bg-amber-500"} ${isSel(m.id) ? "ring-2 ring-info" : ""}`}
                    style={{ left: xOf(m.t), clipPath: "polygon(0 0,100% 0,100% 60%,50% 100%,0 60%)" }}
                    title={`${m.label || m.kind} · ${m.t.toFixed(2)} s`}
                    onPointerDown={(e) => startDrag(e, { kind: "marker", id: m.id })}
                    onPointerMove={onDragMove}
                    onPointerUp={onDragEnd}
                  />
                ) : null,
              )}
            </div>
          </div>

          {/* áudio */}
          {audioLanes.map((l) => {
            const clips = doc.audio.filter((a) => a.lane === l.id);
            if (!clips.length && l.id !== "music") return null;
            const k = `audio:${l.id}`;
            return (
              <Row
                {...rowProps}
                key={l.id}
                label={l.label}
                laneKey={k}
                color="#8b5cf6"
                extra={
                  <button className="grid size-6 place-items-center opacity-70 hover:opacity-100" onClick={() => toggleLane(k, "muted")} title={lane(k).muted ? "Ativar som" : "Silenciar"} aria-label="Silenciar faixa">
                    {lane(k).muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                  </button>
                }
              >
                {clips.map((a) =>
                  clip({
                    id: a.id,
                    kind: "audio",
                    owner: k,
                    g0: a.start,
                    dur: a.duration,
                    color: a.muted || lane(k).muted ? "#64748b" : "#7c3aed",
                    label: a.name,
                    resizable: true,
                    sub: (
                      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-50" preserveAspectRatio="none" viewBox={`0 0 ${Math.max(1, Math.round(a.duration * 40))} 2`}>
                        {a.peaks.slice(Math.round(a.offset * 40), Math.round((a.offset + a.duration) * 40)).map((v, i) => (
                          <rect key={i} x={i} y={1 - v} width="0.8" height={v * 2} fill="#fff" />
                        ))}
                      </svg>
                    ),
                  }),
                )}
              </Row>
            );
          })}

          {/* telão */}
          <Row {...rowProps} label="Telão" laneKey="screen" color="#0f766e">
            {doc.screen.map((x) => {
              const si = doc.scenes.findIndex((s) => s.id === x.sceneId);
              if (si < 0 || !inScope(si)) return null;
              return clip({ id: x.id, kind: "screen", owner: "screen", g0: sceneStart(doc, si) + x.t, dur: x.duration, color: lane("screen").hidden ? "#64748b" : "#0f766e", label: x.kind === "text" ? x.text || "(sem texto)" : x.name, resizable: true });
            })}
          </Row>

          {/* roteiro */}
          <Row {...rowProps} label="Falas e roteiro" laneKey="script" color="#0ea5e9">
            {doc.script.map((x) => {
              const si = doc.scenes.findIndex((s) => s.id === x.sceneId);
              if (si < 0 || !inScope(si)) return null;
              const who = doc.participants.find((p) => p.id === x.participantId);
              return clip({ id: x.id, kind: "script", owner: "script", g0: sceneStart(doc, si) + x.t, dur: Math.max(0.2, x.duration), color: who?.color ?? "#0284c7", label: `${who ? who.code + ": " : ""}${x.text || "(sem texto)"}`, resizable: true });
            })}
          </Row>

          {/* cues */}
          <Row {...rowProps} label="Cues e eventos" laneKey="cues" color="#f43f5e">
            {doc.cues.map((c) => {
              const si = doc.scenes.findIndex((s) => s.id === c.sceneId);
              if (si < 0 || !inScope(si)) return null;
              return diamond({ id: c.id, kind: "cue", owner: "cues", g: sceneStart(doc, si) + c.t, color: c.conditional ? "#a855f7" : "#e11d48", title: `${c.code} ${c.description}`, shape: "flag" });
            })}
          </Row>

          {/* luzes e câmera */}
          {doc.stage.snapshot.lights.length > 0 && (
            <Row {...rowProps} label="Iluminação (cena)" laneKey="lights" color="#eab308">
              {doc.scenes.map((s, si) =>
                inScope(si)
                  ? s.lightKeys.map((k) => diamond({ id: k.id, kind: "lightKey", owner: "lights", g: sceneStart(doc, si) + k.t, color: k.color, title: `${doc.stage.snapshot.lights.find((l) => l.id === k.lightId)?.name ?? "Luz"} · ${k.intensity.toFixed(1)}`, shape: "circle" }))
                  : null,
              )}
            </Row>
          )}
          <Row {...rowProps} label="Câmeras" laneKey="camera" color="#06b6d4">
            {doc.scenes.map((s, si) => (inScope(si) ? s.cameraCuts.map((c) => diamond({ id: c.id, kind: "camera", owner: "camera", g: sceneStart(doc, si) + c.t, color: "#0891b2", title: `${c.camera.startsWith("follow:") ? "Seguir " + (doc.participants.find((p) => p.id === c.camera.slice(7))?.name ?? "") : c.camera}`, shape: "flag" })) : null))}
          </Row>

          {/* participantes */}
          {participants.map((p, pi) => {
            const g = p.groupId ? groupsById.get(p.groupId) : null;
            const showGroupHeader = g && (pi === 0 || participants[pi - 1].groupId !== p.groupId);
            const collapsed = g ? collapsedGroups.has(g.id) : false;
            return (
              <Fragment key={p.id}>
                {showGroupHeader && (
                  <div className="flex" style={{ width: HEADER + width }}>
                    <button
                      className="sticky left-0 z-20 flex h-6 items-center gap-1 border-b border-r border-base-300 bg-base-200 px-2 text-[11px] font-semibold"
                      style={{ width: HEADER }}
                      onClick={() => {
                        const n = new Set(collapsedGroups);
                        if (n.has(g!.id)) n.delete(g!.id);
                        else n.add(g!.id);
                        setCollapsedGroups(n);
                      }}
                    >
                      {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />} {g!.name}
                    </button>
                    <div className="h-6 border-b border-base-300 bg-base-200/50" style={{ width }} />
                  </div>
                )}
                {!collapsed && (
                  <div
                    draggable
                    onDragStart={() => setDragOrder(p.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!dragOrder || dragOrder === p.id) return;
                      const order = participants.map((x) => x.id).filter((x) => x !== dragOrder);
                      order.splice(order.indexOf(p.id), 0, dragOrder);
                      commit({ ...doc, laneOrder: order });
                      setDragOrder(null);
                    }}
                  >
                    <Row
                {...rowProps}
                      label={
                        <button className="truncate text-left font-semibold hover:underline" onClick={() => select({ kind: "participant", id: p.id })} title="Arraste o cabeçalho para reordenar">
                          {p.code} · {p.name}
                        </button>
                      }
                      laneKey={p.id}
                      color={p.color}
                      indent={g ? 10 : 0}
                      onDouble={dbl((t) => addKeyframe(p.id, t))}
                    >
                      {doc.scenes.map((s, si) => {
                        if (!inScope(si)) return null;
                        const base = sceneStart(doc, si);
                        const kfs = s.tracks[p.id]?.keyframes ?? [];
                        return (
                          <Fragment key={s.id}>
                            {kfs.map((k, i) =>
                              kfs[i + 1] ? <div key={`bar${k.id}`} className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded" style={{ left: xOf(base + k.t), width: (kfs[i + 1].t - k.t) * pps, background: k.interp === "constant" ? `${p.color}33` : `${p.color}99` }} /> : null,
                            )}
                            {kfs.map((k, i) => diamond({ id: k.id, kind: "keyframe", owner: p.id, g: base + k.t, color: k.visible ? p.color : "#94a3b8", title: `Keyframe ${i + 1} · ${k.t.toFixed(2)} s · ${k.interp}` }))}
                          </Fragment>
                        );
                      })}
                    </Row>
                    <Row
                {...rowProps}
                      label={<span className="opacity-70">ações</span>}
                      indent={g ? 22 : 12}
                      extra={
                        <div className="dropdown dropdown-end">
                          <button tabIndex={0} className="opacity-60 hover:opacity-100" title="Adicionar ação no cursor" aria-label="Adicionar ação">
                            <Plus size={12} />
                          </button>
                          <ul tabIndex={0} className={cn(toolMenuPanel, "dropdown-content z-50 w-52")}>
                            {(Object.keys(ACTION_LABEL) as ActionKind[]).map((k) => (
                              <li key={k}>
                                <button onClick={() => addAction(p.id, k)}>
                                  <span className="h-2 w-2 rounded-full" style={{ background: LANE_COLORS[ACTION_LANE[k]] }} />
                                  {ACTION_LABEL[k]}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      }
                    >
                      {doc.scenes.map((s, si) =>
                        inScope(si)
                          ? s.actions.filter((a) => a.participantId === p.id).map((a) => clip({ id: a.id, kind: "action", owner: p.id, g0: sceneStart(doc, si) + a.t, dur: a.duration, color: LANE_COLORS[ACTION_LANE[a.kind]], label: a.label, resizable: true }))
                          : null,
                      )}
                    </Row>
                  </div>
                )}
              </Fragment>
            );
          })}
          {participants.length === 0 && <div className="sticky left-0 p-4 text-xs opacity-60">Adicione atores e robôs na biblioteca de participantes para criar faixas.</div>}

          {/* cursor */}
          <div className="pointer-events-none absolute bottom-0 top-0 z-30 w-px bg-primary" style={{ left: HEADER + xOf(now) }}>
            <div className="absolute -left-1.5 top-0 h-2.5 w-3 bg-primary" style={{ clipPath: "polygon(0 0,100% 0,50% 100%)" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

type LaneFlags = { hidden?: boolean; locked?: boolean; muted?: boolean };

/** linha da timeline (componente estável: não perde o arraste ao re-renderizar) */
function Row({
  label,
  laneKey,
  children,
  color,
  extra,
  indent = 0,
  onDouble,
  width,
  lane,
  toggleLane,
}: {
  label: React.ReactNode;
  laneKey?: string;
  children?: React.ReactNode;
  color?: string;
  extra?: React.ReactNode;
  indent?: number;
  onDouble?: (e: React.MouseEvent) => void;
  width: number;
  lane: (k: string) => LaneFlags;
  toggleLane: (k: string, f: "hidden" | "locked" | "muted") => void;
}) {
  const ls = laneKey ? lane(laneKey) : {};
  return (
    <div className="flex" style={{ width: HEADER + width }}>
      <div className="sticky left-0 z-20 flex h-7 shrink-0 items-center gap-1 border-b border-r border-base-300 bg-base-100 px-2 text-[11px]" style={{ width: HEADER, paddingLeft: 8 + indent }}>
        {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />}
        <span className={`flex-1 truncate ${ls.hidden ? "opacity-40" : ""}`}>{label}</span>
        {extra}
        {laneKey && (
          <>
            <button className="grid size-6 place-items-center opacity-70 hover:opacity-100" onClick={() => toggleLane(laneKey, "hidden")} title={ls.hidden ? "Mostrar" : "Ocultar"} aria-label="Ocultar faixa">
              {ls.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
            </button>
            <button className="grid size-6 place-items-center opacity-70 hover:opacity-100" onClick={() => toggleLane(laneKey, "locked")} title={ls.locked ? "Desbloquear" : "Bloquear"} aria-label="Bloquear faixa">
              {ls.locked ? <Lock size={11} /> : <LockOpen size={11} />}
            </button>
          </>
        )}
      </div>
      <div className={`relative h-7 border-b border-base-300/60 ${ls.hidden ? "opacity-30" : ""} ${ls.locked ? "bg-base-200/40" : ""}`} style={{ width }} onDoubleClick={(e) => onDouble && !ls.locked && onDouble(e)}>
        {children}
      </div>
    </div>
  );
}

function itemGlobalTime(doc: ShowDoc, it: SelItem, edge: DragKind): number | null {
  for (let si = 0; si < doc.scenes.length; si++) {
    const s = doc.scenes[si];
    const base = sceneStart(doc, si);
    if (it.kind === "keyframe") for (const tr of Object.values(s.tracks)) for (const k of tr.keyframes) if (k.id === it.id) return base + k.t;
    if (it.kind === "action") {
      const a = s.actions.find((x) => x.id === it.id);
      if (a) return base + (edge === "end" ? a.t + a.duration : a.t);
    }
    if (it.kind === "lightKey") {
      const a = s.lightKeys.find((x) => x.id === it.id);
      if (a) return base + a.t;
    }
    if (it.kind === "camera") {
      const a = s.cameraCuts.find((x) => x.id === it.id);
      if (a) return base + a.t;
    }
  }
  if (it.kind === "script" || it.kind === "cue" || it.kind === "screen") {
    const x = it.kind === "screen" ? doc.screen.find((y) => y.id === it.id) : it.kind === "script" ? doc.script.find((y) => y.id === it.id) : doc.cues.find((y) => y.id === it.id);
    if (!x) return null;
    const si = doc.scenes.findIndex((s) => s.id === x.sceneId);
    const dur = "duration" in x ? x.duration : 0;
    return sceneStart(doc, si) + (edge === "end" ? x.t + dur : x.t);
  }
  if (it.kind === "audio") {
    const a = doc.audio.find((x) => x.id === it.id);
    return a ? (edge === "end" ? a.start + a.duration : a.start) : null;
  }
  if (it.kind === "marker") return doc.markers.find((m) => m.id === it.id)?.t ?? null;
  return null;
}
