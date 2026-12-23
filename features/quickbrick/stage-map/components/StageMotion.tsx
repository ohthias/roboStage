"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  Building2,
  Clapperboard,
  Columns2,
  Download,
  Eye,
  FileJson,
  FolderOpen,
  History,
  Maximize2,
  MousePointer2,
  PenLine,
  Redo2,
  RefreshCw,
  Route,
  Ruler,
  Square,
  Undo2,
  Upload,
  Video,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import type { StageEngine } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { ResizeHandle, usePanelSize } from "@/features/quickbrick/shared/components/stage/layout";
import { ToolScope } from "@/components/stage";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import VersionsModal from "@/features/quickbrick/shared/components/stage/VersionsModal";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { designUrl, hardNavigate, listStages, loadStage, saveStage } from "@/features/quickbrick/shared/lib/stage-core/bridge";
import { CHANGE_LABEL } from "@/features/quickbrick/shared/lib/stage-core/diff";
import { sanitizeStageSpec, STAGE_PRESETS, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { base64ToBlob, idbAll, idbDelete, idbGet, idbPut, putBlob, saveVersion } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { sampleDoc } from "@/features/quickbrick/stage-map/lib/stage";
import { applyStage, stageImpact, type StageImpact } from "@/features/quickbrick/stage-map/lib/impact";
import { insertKeyframeAt } from "@/features/quickbrick/stage-map/lib/choreo";
import { legacyStageDocs, migrateAny, migrateV1 } from "@/features/quickbrick/stage-map/lib/migrate";
import { defaultShow, fmtClock, newMarker, newScene, participantsFromStage, sanitizeShow, sceneStart, showDuration } from "@/features/quickbrick/stage-map/lib/model";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { obrRules } from "@/features/quickbrick/stage-map/lib/rules";
import { exportPdf, exportScenePng, exportShowJson, PDF_LABEL, videoSupport, type PdfKind } from "@/features/quickbrick/stage-map/lib/exports";
import Inspector from "@/features/quickbrick/stage-map/components/Inspector";
import { AlertsPanel, AnalyticsPanel, AudioPanel, CuesPanel, ParticipantsPanel, RehearsalLog, ScriptEditor, TechDisplay } from "@/features/quickbrick/stage-map/components/Panels";
import Stage2D, { type ChoreoTool } from "@/features/quickbrick/stage-map/components/Stage2D";
import Stage3DView from "@/features/quickbrick/stage-map/components/Stage3DView";
import Storyboard, { SceneThumb } from "@/features/quickbrick/stage-map/components/Storyboard";
import { StoreProvider, useClock, useStore, type WorkMode } from "@/features/quickbrick/stage-map/hooks/store";
import Timeline from "@/features/quickbrick/stage-map/components/Timeline";
import { InlineDialog } from "@/features/quickbrick/shared/components/stage/InlineDialog";

/* ------------------------------------------------------------------ */
/*                             inicialização                          */
/* ------------------------------------------------------------------ */

const KV_LAST = "stagemotion:last";
const KV_MIGRATED = "stagemotion:migrated-v1";

async function saveShow(doc: ShowDoc) {
  await idbPut("shows", doc.id, doc);
  await idbPut("kv", KV_LAST, doc.id);
}

async function loadShow(id: string): Promise<ShowDoc | null> {
  const raw = await idbGet<unknown>("shows", id);
  return raw ? sanitizeShow(raw) : null;
}

function showFromStage(stage: StageSpec): ShowDoc {
  const d = defaultShow(stage);
  d.title = `Apresentação — ${stage.name}`;
  const { participants, keyframes } = participantsFromStage(d, stage);
  d.participants = participants;
  d.laneOrder = participants.map((p) => p.id);
  for (const [pid, k] of Object.entries(keyframes)) d.scenes[0].tracks[pid] = { keyframes: [k] };
  return d;
}

export default function StageMotion() {
  const [boot, setBoot] = useState<{ doc: ShowDoc; notice: string | null } | null>(null);
  useEffect(() => {
    (async () => {
      const q = new URLSearchParams(window.location.search);
      const stageId = q.get("stage");
      const showId = q.get("show");
      let notice: string | null = null;
      let doc: ShowDoc | null = null;
      if (showId) doc = await loadShow(showId);
      if (!doc && stageId) {
        const stage = await loadStage(stageId);
        if (stage) {
          doc = showFromStage(stage);
          await saveShow(doc);
          notice = `Apresentação criada sobre o palco “${stage.name}”.`;
        } else notice = "O palco pedido não foi encontrado neste navegador.";
      }
      if (!(await idbGet<boolean>("kv", KV_MIGRATED))) {
        // apresentações do Mapa de palco antigo (biblioteca local) viram projetos novos, uma vez só
        try {
          const olds = legacyStageDocs(window.localStorage).map(migrateV1);
          for (const m of olds) await saveShow(m);
          if (olds.length) {
            if (!doc) doc = olds[0];
            notice = `${olds.length === 1 ? "Sua apresentação" : `${olds.length} apresentações`} do Mapa de palco antigo ${olds.length === 1 ? "foi migrada" : "foram migradas"} para o novo formato. Os originais continuam salvos no navegador.`;
          }
        } catch {
          /* ignora */
        }
        await idbPut("kv", KV_MIGRATED, true);
      }
      if (!doc) {
        const last = await idbGet<string>("kv", KV_LAST);
        if (last) doc = await loadShow(last);
      }
      if (!doc) {
        doc = defaultShow();
        await saveShow(doc);
      }
      if (stageId || showId) window.history.replaceState(null, "", `${window.location.pathname}?show=${encodeURIComponent(doc.id)}`);
      setBoot({ doc, notice });
    })();
  }, []);
  if (!boot)
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <span className="loading loading-spinner" />
      </div>
    );
  return (
    <StoreProvider key={boot.doc.id} initial={boot.doc}>
      <Workstation notice={boot.notice} />
    </StoreProvider>
  );
}

/* ------------------------------------------------------------------ */
/*                           estação de trabalho                      */
/* ------------------------------------------------------------------ */

const MODES: { id: WorkMode; label: string; hint: string }[] = [
  { id: "direction", label: "Direção", hint: "Organização narrativa e storyboard" },
  { id: "choreo", label: "Coreografia", hint: "Trajetórias e movimentações" },
  { id: "sync", label: "Sincronização", hint: "Timeline, áudio e eventos" },
  { id: "rehearsal", label: "Ensaio", hint: "Reprodução e análise" },
  { id: "script", label: "Roteiro", hint: "Falas, instruções e documentação" },
];

type CenterView = "2d" | "3d" | "split";

function Workstation({ notice }: { notice: string | null }) {
  const st = useStore();
  const { doc, docRef, commit, undo, redo, canUndo, canRedo, mode, setMode, clock, sceneIndex, selection, alerts, view, setView } = st;
  const { addToast } = useToast();
  const mobile = useIsMobile();
  const [saved, setSaved] = useState<"saved" | "saving" | "dirty">("saved");
  const [centerView, setCenterView] = useState<CenterView>("2d");
  const [tool, setTool] = useState<ChoreoTool>("select");
  const [leftTab, setLeftTab] = useState<"scenes" | "cast" | "audio" | "cues">("scenes");
  const [rightTab, setRightTab] = useState<"props" | "alerts" | "tech" | "analytics" | "rehearsals">("props");
  const [leftW, setLeftW] = usePanelSize("motion-left", 250, 190, 420);
  const [rightW, setRightW] = usePanelSize("motion-right", 320, 250, 520);
  const [bottomH, setBottomH] = usePanelSize("motion-bottom", 270, 120, 700);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [presenting, setPresenting] = useState(false);
  const [modal, setModal] = useState<null | "projects" | "versions" | "stage" | "update">(null);
  const [impact, setImpact] = useState<{ next: StageSpec; impact: StageImpact } | null>(null);
  const [sourceNewer, setSourceNewer] = useState<StageSpec | null>(null);
  const [exporting, setExporting] = useState<null | { run: (svg: (i: number) => SVGSVGElement | null) => Promise<void> }>(null);
  const [recording, setRecording] = useState(false);
  const engine = useRef<StageEngine | null>(null);
  const [hasEngine, setHasEngine] = useState(false);
  const stage2dSvg = useRef<SVGSVGElement | null>(null);
  const exportSvgs = useRef<(SVGSVGElement | null)[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const stageInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (notice) addToast(notice);
  }, [notice, addToast]);
  const onEngine = useCallback((e: StageEngine | null) => {
    engine.current = e;
    setHasEngine(!!e);
  }, []);

  /* ------------------------------ salvamento ------------------------------ */
  const lastSaved = useRef(JSON.stringify(doc));
  useEffect(() => {
    const s = JSON.stringify(doc);
    if (s === lastSaved.current) return;
    setSaved("dirty");
    const id = setTimeout(async () => {
      setSaved("saving");
      const d = { ...docRef.current, updatedAt: new Date().toISOString() };
      lastSaved.current = JSON.stringify(docRef.current);
      await saveShow(d);
      setSaved("saved");
    }, 700);
    return () => clearTimeout(id);
  }, [doc, docRef]);
  useEffect(() => {
    const id = setInterval(() => saveVersion("show", docRef.current.id, docRef.current, "Automática", true), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [docRef]);

  // palco de origem mais novo?
  useEffect(() => {
    const src = doc.stage.sourceId;
    if (!src) return;
    loadStage(src).then((s) => setSourceNewer(s && s.revision !== doc.stage.sourceRevision ? s : null));
  }, [doc.stage.sourceId, doc.stage.sourceRevision]);

  // modo de trabalho ajusta a vista central
  const changeMode = useCallback(
    (m: WorkMode) => {
      setMode(m);
      if (m === "rehearsal") {
        setCenterView("3d");
        setRightTab("tech");
      } else if (m === "choreo") setRightTab("props");
      else if (m === "sync") setLeftTab("audio");
    },
    [setMode],
  );

  /* ------------------------------ teclado ------------------------------ */
  const deleteSelection = useCallback(() => {
    const ids = new Set(selection.map((s) => s.id));
    if (!ids.size) return;
    const d = docRef.current;
    if (selection.some((s) => s.kind === "participant" || s.kind === "scene" || s.kind === "show")) return;
    commit({
      ...d,
      scenes: d.scenes.map((s) => ({
        ...s,
        tracks: Object.fromEntries(Object.entries(s.tracks).map(([k, v]) => [k, { keyframes: v.keyframes.filter((x) => !ids.has(x.id)) }])),
        actions: s.actions.filter((x) => !ids.has(x.id)),
        lightKeys: s.lightKeys.filter((x) => !ids.has(x.id)),
        cameraCuts: s.cameraCuts.filter((x) => !ids.has(x.id)),
      })),
      script: d.script.filter((x) => !ids.has(x.id)),
      cues: d.cues.filter((x) => !ids.has(x.id)),
      audio: d.audio.filter((x) => !ids.has(x.id)),
      markers: d.markers.filter((x) => !ids.has(x.id)),
    });
    st.setSelection([]);
  }, [selection, commit, docRef, st]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      const k = e.key;
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const d = docRef.current;
      const fps = d.technical.fps;
      if (k === " ") {
        if (el?.tagName === "BUTTON") return;
        e.preventDefault();
        clock.toggle();
      } else if (k === "ArrowLeft" || k === "ArrowRight") {
        e.preventDefault();
        const dt = (e.shiftKey ? 1 : 1 / fps) * (k === "ArrowLeft" ? -1 : 1);
        st.seekGlobal(clock.time + dt);
      } else if (k === "Home") st.seekGlobal(clock.range.start);
      else if (k === "End") st.seekGlobal(clock.range.end);
      else if (k === "Delete" || k === "Backspace") {
        e.preventDefault();
        deleteSelection();
      } else if (k === "Escape") {
        st.setSelection([]);
        setTool("select");
        setPresenting(false);
      } else if (k === "k" || k === "K") {
        const pid = selection.find((s) => s.kind === "participant")?.id ?? selection.find((s) => s.kind === "keyframe")?.owner;
        if (!pid) return;
        const local = Math.max(0, clock.time - sceneStart(d, sceneIndex));
        const spec = d.stage.snapshot;
        st.patchKeyframes(sceneIndex, pid, (kfs) => insertKeyframeAt(kfs, Math.round(local * 10) / 10, { x: spec.stage.width / 2, y: spec.stage.depth / 2 }).kfs);
      } else if (k === "b" || k === "B") commit({ ...d, markers: [...d.markers, newMarker(clock.time, "beat")] });
      else if (k === "m" || k === "M") commit({ ...d, markers: [...d.markers, newMarker(clock.time, "marker", "Marcador")] });
      else if (k === "f" || k === "F") setPresenting((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, clock, st, deleteSelection, selection, sceneIndex, docRef, commit]);

  /* ------------------------------ palco ------------------------------ */
  async function editStageDesign() {
    let id = doc.stage.sourceId;
    if (!id || !(await loadStage(id))) {
      const spec = { ...doc.stage.snapshot, id: doc.stage.snapshot.id || uid("stage-") };
      await saveStage(spec);
      id = spec.id;
      commit({ ...doc, stage: { snapshot: spec, sourceId: id, sourceRevision: spec.revision } });
      await saveShow({ ...docRef.current, stage: { snapshot: spec, sourceId: id, sourceRevision: spec.revision } });
    } else await saveShow(docRef.current);
    hardNavigate(designUrl(id));
  }

  function reviewStage(next: StageSpec) {
    setImpact({ next, impact: stageImpact(doc, next) });
    setModal("update");
  }

  async function importStageFile(f: File) {
    try {
      const s = sanitizeStageSpec(JSON.parse(await f.text()));
      if (!s) throw new Error();
      for (const a of s.assets) if (a.data) await putBlob(a.blobKey || a.id, base64ToBlob(a.data));
      const clean = { ...s, assets: s.assets.map(({ data: _d, ...a }) => ({ ...a, blobKey: a.blobKey || a.id })) };
      await saveStage(clean);
      reviewStage(clean);
    } catch {
      addToast("Arquivo inválido: não parece um projeto do Design de Palcos (.palco.json).");
    }
  }

  async function importShowFile(f: File) {
    try {
      const m = migrateAny(JSON.parse(await f.text()));
      if (!m) throw new Error();
      let d = m.doc;
      for (const a of d.audio) if (a.data) await putBlob(a.blobKey, base64ToBlob(a.data, a.mime));
      for (const a of d.stage.snapshot.assets) if (a.data) await putBlob(a.blobKey || a.id, base64ToBlob(a.data));
      d = { ...d, audio: d.audio.map(({ data: _d, ...a }) => a), stage: { ...d.stage, snapshot: { ...d.stage.snapshot, assets: d.stage.snapshot.assets.map(({ data: _d, ...a }) => a) } } };
      if (await loadShow(d.id)) d = { ...d, id: uid("show-"), title: `${d.title} (importada)` };
      await saveShow(d);
      hardNavigate(`?show=${encodeURIComponent(d.id)}`);
      if (m.migrated) addToast("Projeto antigo migrado para o novo formato.");
    } catch {
      addToast("Arquivo inválido: não parece uma apresentação.");
    }
  }

  /* ------------------------------ exportações ------------------------------ */
  function runWithSceneSvgs(fn: (svg: (i: number) => SVGSVGElement | null) => Promise<void>) {
    setExporting({ run: fn });
  }
  useEffect(() => {
    if (!exporting) return;
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        try {
          await exporting.run((i) => exportSvgs.current[i] ?? null);
        } catch {
          addToast("Falha ao exportar.");
        } finally {
          setExporting(null);
        }
      }),
    );
    return () => cancelAnimationFrame(id);
  }, [exporting, addToast]);

  async function recordVideo() {
    const type = videoSupport();
    const e = engine.current;
    if (!type || !e?.getCanvas()) {
      addToast(type ? "Abra a vista 3D para gravar." : "Este navegador não permite gravar vídeo do canvas.");
      return;
    }
    const canvas = e.getCanvas()!;
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks()]);
    if (doc.audio.length) for (const t of st.audio.recordStream().getAudioTracks()) stream.addTrack(t);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    rec.onstop = () => {
      download(new Blob(chunks, { type }), `${slugify(doc.title, "apresentacao")}.${type.includes("mp4") ? "mp4" : "webm"}`);
      setRecording(false);
      clock.setOnEnd(null);
    };
    st.setScope("show");
    clock.setRange(0, showDuration(doc));
    clock.setLoop(false);
    clock.seek(0);
    setRecording(true);
    rec.start(250);
    clock.setOnEnd(() => rec.state !== "inactive" && rec.stop());
    setTimeout(() => clock.play(), 300);
  }

  /* ------------------------------ layout ------------------------------ */
  const ruleErrors = useMemo(() => obrRules(doc).filter((r) => r.level === "error").length, [doc]);
  const seriousAlerts = alerts.filter((a) => a.cls === "collision" || a.cls === "motion" || a.cls === "out-of-bounds" || a.cls === "restricted").length + ruleErrors;
  const total = showDuration(doc);
  const showStageTools = mode === "choreo" || mode === "sync";

  const centerStage = (
    <div className="flex h-full min-h-0 flex-col">
      {showStageTools && (
        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-base-300 px-2 py-1">
          <div className="join">
            {(
              [
                ["2d", <Square key="a" size={13} />, "2D"],
                ["split", <Columns2 key="b" size={13} />, "2D + 3D"],
                ["3d", <Box key="c" size={13} />, "3D"],
              ] as [CenterView, React.ReactNode, string][]
            ).map(([v, ic, l]) => (
              <button key={v} className={`btn btn-xs join-item ${centerView === v ? "btn-active" : ""}`} onClick={() => setCenterView(v)}>
                {ic} {l}
              </button>
            ))}
          </div>
          {centerView !== "3d" && (
            <div className="join ml-1">
              {(
                [
                  ["select", <MousePointer2 key="s" size={13} />, "Selecionar e mover (arraste o participante para gravar a pose no instante atual)"],
                  ["waypoint", <Route key="w" size={13} />, "Waypoints: clique no palco para acrescentar pontos ao participante selecionado"],
                  ["draw", <PenLine key="d" size={13} />, "Desenhar trajetória livre a partir do instante atual"],
                  ["measure", <Ruler key="m" size={13} />, "Medir distâncias"],
                ] as [ChoreoTool, React.ReactNode, string][]
              ).map(([t, ic, hint]) => (
                <button key={t} className={`btn btn-xs join-item ${tool === t ? "btn-primary" : ""}`} onClick={() => setTool(t)} title={hint}>
                  {ic}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1" />
          {(
            [
              ["trajectories", "Trajetórias"],
              ["onion", "Onion skin"],
              ["labels", "Nomes"],
              ["alerts", "Alertas"],
              ["grid", "Grade"],
              ["heatmap", "Mapa de calor"],
              ["collisionShapes", "Áreas de colisão"],
              ["autoKey", "Auto-keyframe"],
              ["snapSpace", "Ímã 50 mm"],
            ] as [keyof typeof view, string][]
          ).map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center gap-1 text-[11px]">
              <input type="checkbox" className="checkbox checkbox-xs" checked={view[k]} onChange={(e) => setView({ ...view, [k]: e.target.checked })} />
              {l}
            </label>
          ))}
        </div>
      )}
      <div className={`grid min-h-0 flex-1 ${centerView === "split" && !mobile ? "grid-cols-2" : "grid-cols-1"}`}>
        {(centerView !== "3d" || mobile) && (
          <div className="min-h-0 overflow-hidden bg-slate-200">
            <Stage2D tool={tool} svgRef={stage2dSvg} interactive={!presenting} />
          </div>
        )}
        {centerView !== "2d" && !mobile && (
          <div className="min-h-0 border-l border-base-300">
            <Stage3DView onEngine={onEngine} />
          </div>
        )}
      </div>
    </div>
  );

  const center =
    mode === "direction" ? (
      <Storyboard />
    ) : mode === "script" ? (
      <ScriptEditor />
    ) : mode === "rehearsal" ? (
      <div className="relative flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-base-300 px-2 py-1 text-xs">
          <div className="join">
            {(["3d", "split", "2d"] as CenterView[]).map((v) => (
              <button key={v} className={`btn btn-xs join-item ${centerView === v ? "btn-active" : ""}`} onClick={() => setCenterView(v)}>
                {v === "split" ? "2D + 3D" : v.toUpperCase()}
              </button>
            ))}
          </div>
          <button className="btn btn-xs" onClick={() => setPresenting(true)} title="Visualizar só a encenação (F)">
            <Eye size={12} /> Modo apresentação
          </button>
          <button className="btn btn-xs" disabled={recording || !videoSupport()} onClick={recordVideo} title="Grava a apresentação completa em vídeo (WebM)">
            <Video size={12} /> {recording ? "Gravando…" : "Gravar vídeo"}
          </button>
          <span className="opacity-60">Espaço reproduz · ←/→ quadro a quadro · F tela de apresentação</span>
        </div>
        <div className={`grid min-h-0 flex-1 ${centerView === "split" ? "grid-cols-2" : "grid-cols-1"}`}>
          {centerView !== "3d" && (
            <div className="min-h-0 overflow-hidden bg-slate-200">
              <Stage2D tool="select" svgRef={stage2dSvg} interactive={false} />
            </div>
          )}
          {centerView !== "2d" && (
            <div className="min-h-0">
              <Stage3DView onEngine={onEngine} initialView="audience" />
            </div>
          )}
        </div>
      </div>
    ) : (
      centerStage
    );

  if (presenting)
    return (
      <div className="fixed inset-0 z-[100] flex flex-col bg-black">
        <div className="min-h-0 flex-1">
          <Stage3DView bare onEngine={onEngine} initialView="audience" />
        </div>
        <PresenterBar onExit={() => setPresenting(false)} />
      </div>
    );

  return (
    <ToolScope className="flex w-full flex-col gap-2 bg-transparent">
      {/* barra superior */}
      <header className="flex flex-wrap items-center gap-2 rounded-box bg-base-100 px-3 py-2 shadow-sm">
        <input className="input input-sm w-56 font-semibold" value={doc.title} aria-label="Título da apresentação" onFocus={st.checkpoint} onChange={(e) => st.live({ ...doc, title: e.target.value })} />
        <span className={`badge badge-sm ${saved === "saved" ? "badge-success badge-soft" : "badge-ghost"}`} title="Salvo automaticamente neste navegador (IndexedDB)">
          {saved === "saved" ? "Salvo" : saved === "saving" ? "Salvando…" : "Pendente"}
        </span>
        <span className="badge badge-ghost badge-sm font-mono">{fmtClock(total)}</span>
        <button className={`badge badge-sm gap-1 ${seriousAlerts ? "badge-warning" : "badge-success badge-soft"}`} onClick={() => setRightTab("alerts")} title="Alertas espaciais e de movimento">
          <AlertTriangle size={10} /> {seriousAlerts}
        </button>
        <div role="tablist" className="tabs tabs-box tabs-sm bg-base-200">
          {MODES.map((m) => (
            <button key={m.id} role="tab" className={`tab ${mode === m.id ? "tab-active" : ""}`} onClick={() => changeMode(m.id)} title={m.hint}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <div className="join">
          <button className="btn btn-sm join-item" onClick={undo} disabled={!canUndo} title="Desfazer (Ctrl+Z)">
            <Undo2 size={15} />
          </button>
          <button className="btn btn-sm join-item" onClick={redo} disabled={!canRedo} title="Refazer (Ctrl+Shift+Z)">
            <Redo2 size={15} />
          </button>
        </div>
        <button className="btn btn-sm" onClick={() => setModal("projects")}>
          <FolderOpen size={14} /> Projetos
        </button>
        <button className="btn btn-sm" onClick={() => setModal("versions")} title="Versões locais">
          <History size={14} />
        </button>
        <div className="dropdown dropdown-end">
          <button tabIndex={0} className={`btn btn-sm ${sourceNewer ? "btn-warning" : ""}`}>
            <Building2 size={14} /> Palco
          </button>
          <ul tabIndex={0} className="menu dropdown-content z-40 mt-1 w-72 rounded-box bg-base-100 p-2 text-sm shadow-lg">
            <li className="menu-title text-xs">{doc.stage.snapshot.name} · rev. {doc.stage.sourceRevision ?? "—"}</li>
            <li>
              <button onClick={editStageDesign}>
                <Building2 size={14} /> Editar design do palco
              </button>
            </li>
            {sourceNewer && (
              <li>
                <button onClick={() => reviewStage(sourceNewer)}>
                  <RefreshCw size={14} /> Atualizar para a revisão {sourceNewer.revision}
                </button>
              </li>
            )}
            <li>
              <button onClick={() => setModal("stage")}>Trocar/importar palco…</button>
            </li>
            <li>
              <button onClick={() => stageInput.current?.click()}>Importar arquivo .palco.json</button>
            </li>
          </ul>
        </div>
        <div className="dropdown dropdown-end">
          <button tabIndex={0} className="btn btn-sm">
            <Download size={14} /> Exportar
          </button>
          <ul tabIndex={0} className="menu dropdown-content z-40 mt-1 max-h-[70vh] w-72 flex-nowrap overflow-auto rounded-box bg-base-100 p-2 text-sm shadow-lg">
            <li className="menu-title text-xs">Projeto</li>
            <li>
              <button onClick={() => exportShowJson(doc, false)}>
                <FileJson size={14} /> JSON (.apresentacao.json)
              </button>
            </li>
            <li>
              <button onClick={() => exportShowJson(doc, true).then(() => addToast("Exportado com áudios e modelos embutidos."))}>
                <FileJson size={14} /> JSON com áudio e modelos
              </button>
            </li>
            <li className="menu-title text-xs">PDF</li>
            {(Object.keys(PDF_LABEL) as PdfKind[]).map((k) => (
              <li key={k}>
                <button onClick={() => runWithSceneSvgs((svg) => exportPdf(k, docRef.current, alerts, svg))}>{PDF_LABEL[k]}</button>
              </li>
            ))}
            <li className="menu-title text-xs">Imagens</li>
            <li>
              <button
                onClick={() => {
                  if (stage2dSvg.current) exportScenePng(stage2dSvg.current, doc, `cena-${sceneIndex + 1}-${(clock.time - sceneStart(doc, sceneIndex)).toFixed(1)}s`);
                  else addToast("Abra a vista 2D para exportar.");
                }}
              >
                PNG do palco agora (cena {sceneIndex + 1})
              </button>
            </li>
            <li>
              <button onClick={() => runWithSceneSvgs(async (svg) => { for (let i = 0; i < docRef.current.scenes.length; i++) { const s = svg(i); if (s) await exportScenePng(s, docRef.current, `mapa-cena-${i + 1}`); } })}>
                PNG dos mapas de trajetória (todas as cenas)
              </button>
            </li>
            <li>
              <button disabled={!hasEngine} onClick={() => { const u = engine.current?.screenshot(2); if (u) fetch(u).then((r) => r.blob()).then((b) => download(b, `${slugify(doc.title)}-3d.png`)); }}>
                Captura do palco 3D
              </button>
            </li>
            <li className="menu-title text-xs">Vídeo</li>
            <li>
              <button disabled={!videoSupport() || recording} onClick={() => { changeMode("rehearsal"); setTimeout(recordVideo, 400); }}>
                <Video size={14} /> Gravação da simulação {videoSupport() ? "(WebM)" : "(não suportado aqui)"}
              </button>
            </li>
          </ul>
        </div>
        <button className="btn btn-sm" onClick={() => fileInput.current?.click()} title="Abrir .apresentacao.json ou .mapa-de-palco.json antigo">
          <Upload size={14} /> Abrir
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importShowFile(f); e.target.value = ""; }} />
        <input ref={stageInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importStageFile(f); e.target.value = ""; }} />
      </header>

      {sourceNewer && (
        <div className="alert alert-soft alert-warning py-2 text-sm">
          O palco “{sourceNewer.name}” foi alterado no Design de Palcos (revisão {sourceNewer.revision}). A coreografia não muda sozinha.
          <button className="btn btn-xs" onClick={() => reviewStage(sourceNewer)}>
            Revisar e atualizar
          </button>
        </div>
      )}

      <div className="flex flex-col overflow-hidden rounded-box border border-base-300 bg-base-100" style={{ height: mobile ? "auto" : "calc(100vh - 150px)", minHeight: 620 }}>
        <div className={`flex min-h-0 flex-1 ${mobile ? "flex-col" : ""}`}>
          {/* esquerdo */}
          {leftOpen && !mobile && (
            <>
              <aside className="flex shrink-0 flex-col overflow-hidden border-r border-base-300" style={{ width: leftW }}>
                <div role="tablist" className="tabs tabs-border tabs-xs shrink-0 px-1 pt-1">
                  {(
                    [
                      ["scenes", "Cenas"],
                      ["cast", "Elenco"],
                      ["audio", "Áudio"],
                      ["cues", "Cues"],
                    ] as const
                  ).map(([k, l]) => (
                    <button key={k} role="tab" className={`tab ${leftTab === k ? "tab-active" : ""}`} onClick={() => setLeftTab(k)}>
                      {l}
                    </button>
                  ))}
                </div>
                <div className="min-h-0 flex-1 overflow-auto">
                  {leftTab === "scenes" && <Storyboard compact />}
                  {leftTab === "cast" && <ParticipantsPanel />}
                  {leftTab === "audio" && <AudioPanel />}
                  {leftTab === "cues" && <CuesPanel />}
                </div>
                <button className="btn btn-ghost btn-xs rounded-none border-t border-base-300" onClick={() => st.setSelection([{ kind: "show", id: doc.id }])}>
                  <Clapperboard size={12} /> Dados da apresentação
                </button>
              </aside>
              <ResizeHandle dir="x" value={leftW} label="Redimensionar painel esquerdo" onDelta={(d) => setLeftW(leftW + d)} />
            </>
          )}
          {/* centro */}
          <div className={`relative min-w-0 flex-1 ${mobile ? "h-[55vh]" : ""}`}>
            <div className="absolute bottom-1 right-1 z-10 flex gap-1">
              {!mobile && (
                <>
                  <button className="btn btn-ghost btn-xs bg-base-100/70" onClick={() => setLeftOpen(!leftOpen)} title="Painel esquerdo">
                    ⟨
                  </button>
                  <button className="btn btn-ghost btn-xs bg-base-100/70" onClick={() => setRightOpen(!rightOpen)} title="Painel direito">
                    ⟩
                  </button>
                </>
              )}
              <button className="btn btn-ghost btn-xs bg-base-100/70" onClick={() => setPresenting(true)} title="Modo apresentação (F)">
                <Maximize2 size={12} />
              </button>
            </div>
            {center}
          </div>
          {/* direito */}
          {rightOpen && (
            <>
              {!mobile && <ResizeHandle dir="x" value={rightW} label="Redimensionar painel direito" onDelta={(d) => setRightW(rightW - d)} />}
              <aside className={`flex shrink-0 flex-col overflow-hidden ${mobile ? "max-h-[50vh] border-t" : "border-l"} border-base-300`} style={{ width: mobile ? "100%" : rightW }}>
                <div role="tablist" className="tabs tabs-border tabs-xs shrink-0 px-1 pt-1">
                  {(
                    [
                      ["props", "Propriedades"],
                      ["alerts", `Alertas${seriousAlerts ? ` (${seriousAlerts})` : ""}`],
                      ["tech", "Ensaio técnico"],
                      ["rehearsals", "Ensaios"],
                      ["analytics", "Análise"],
                    ] as const
                  ).map(([k, l]) => (
                    <button key={k} role="tab" className={`tab ${rightTab === k ? "tab-active" : ""}`} onClick={() => setRightTab(k)}>
                      {l}
                    </button>
                  ))}
                </div>
                <div className="min-h-0 flex-1 overflow-auto">
                  {rightTab === "props" && <Inspector />}
                  {rightTab === "alerts" && <AlertsPanel />}
                  {rightTab === "tech" && <TechDisplay />}
                  {rightTab === "rehearsals" && <RehearsalLog />}
                  {rightTab === "analytics" && <AnalyticsPanel />}
                </div>
              </aside>
            </>
          )}
        </div>
        {/* timeline */}
        {!mobile && <ResizeHandle dir="y" value={bottomH} label="Redimensionar timeline" onDelta={(d) => setBottomH(bottomH - d)} />}
        <div className="shrink-0 border-t border-base-300" style={{ height: mobile ? 260 : mode === "sync" ? Math.max(bottomH, 380) : mode === "direction" || mode === "script" ? Math.min(bottomH, 200) : bottomH }}>
          <Timeline expanded={mode === "sync"} />
        </div>
      </div>

      {/* miniaturas escondidas para exportação */}
      {exporting && (
        <div className="pointer-events-none fixed -left-[9999px] top-0 h-[600px] w-[600px]" aria-hidden>
          {doc.scenes.map((s, i) => (
            <div key={s.id} className="h-[600px] w-[600px]">
              <SceneThumb spec={doc.stage.snapshot} scene={s} participants={doc.participants} svgRef={(el) => (exportSvgs.current[i] = el)} />
            </div>
          ))}
        </div>
      )}
      {exporting && (
        <div className="toast toast-center z-50">
          <div className="alert alert-info">
            <span className="loading loading-spinner loading-sm" /> Gerando exportação…
          </div>
        </div>
      )}

      {modal === "projects" && <ShowProjectsModal current={doc} onClose={() => setModal(null)} />}
      {modal === "versions" && (
        <VersionsModal
          id={doc.id}
          onClose={() => setModal(null)}
          onSaveNow={() => saveVersion("show", doc.id, doc, "Manual", false).then(() => addToast("Versão salva."))}
          onRestore={(v) => {
            const d = sanitizeShow(v.data);
            if (!d) return;
            commit({ ...d, id: doc.id });
            setModal(null);
            addToast("Versão restaurada (dá para desfazer).");
          }}
        />
      )}
      {modal === "stage" && <StagePickerModal onClose={() => setModal(null)} onPick={(s) => reviewStage(s)} />}
      {modal === "update" && impact && (
        <StageUpdateModal
          impact={impact.impact}
          next={impact.next}
          onClose={() => {
            setModal(null);
            setImpact(null);
          }}
          onConfirm={() => {
            commit(applyStage(docRef.current, impact.next));
            setModal(null);
            setImpact(null);
            setSourceNewer(null);
            addToast("Palco atualizado. Trajetórias e cenas foram mantidas; revise os itens apontados.");
          }}
        />
      )}
    </ToolScope>
  );
}

function PresenterBar({ onExit }: { onExit: () => void }) {
  const { clock, doc } = useStore();
  const { t, playing } = useClock();
  return (
    <div className="flex items-center gap-3 bg-black/80 px-4 py-2 text-white">
      <button className="btn btn-sm btn-primary" onClick={() => clock.toggle()}>
        {playing ? "Pausar" : "Reproduzir"}
      </button>
      <span className="font-mono">
        {fmtClock(t)} / {fmtClock(showDuration(doc))}
      </span>
      <span className="flex-1 truncate opacity-70">{doc.title}</span>
      <button className="btn btn-sm btn-ghost text-white" onClick={onExit}>
        Sair (Esc)
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                                modais                              */
/* ------------------------------------------------------------------ */

function ShowProjectsModal({ current, onClose }: { current: ShowDoc; onClose: () => void }) {
  const { confirm } = useStore();
  const [list, setList] = useState<ShowDoc[] | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const refresh = useCallback(async () => {
    const all = await idbAll<unknown>("shows");
    setList(all.map((x) => sanitizeShow(x.value)).filter((x): x is ShowDoc => !!x).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }, []);
  useEffect(() => {
    idbAll<unknown>("shows").then((all) => setList(all.map((x) => sanitizeShow(x.value)).filter((x): x is ShowDoc => !!x).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))));
  }, []);
  const open = (id: string) => hardNavigate(`?show=${encodeURIComponent(id)}`);
  const templates: { label: string; description: string; build: () => ShowDoc }[] = [
    { label: "Apresentação vazia", description: "Palco oficial 2,70 × 2,70 m e uma cena.", build: () => defaultShow() },
    {
      label: "Estrutura em 3 atos",
      description: "Abertura, desenvolvimento e final, com cenas sugeridas e cues de música e encerramento.",
      build: () => {
        const d = defaultShow();
        d.title = "Apresentação em 3 atos";
        d.acts = [
          { id: uid("act-"), title: "Ato 1 — Abertura", notes: "" },
          { id: uid("act-"), title: "Ato 2 — Conflito", notes: "" },
          { id: uid("act-"), title: "Ato 3 — Final", notes: "" },
        ];
        d.scenes = [
          newScene(1, { title: "Apresentação dos personagens", actId: d.acts[0].id, duration: 30 }),
          newScene(2, { title: "O problema", actId: d.acts[1].id, duration: 40 }),
          newScene(3, { title: "Os robôs entram em ação", actId: d.acts[1].id, duration: 45 }),
          newScene(4, { title: "Resolução e despedida", actId: d.acts[2].id, duration: 35 }),
        ];
        d.cues = [
          { id: uid("q-"), code: "Q1", sceneId: d.scenes[0].id, t: 0, description: "Música começa", owner: "Som", kind: "music", conditional: false, condition: "", dependsOn: [] },
          { id: uid("q-"), code: "Q2", sceneId: d.scenes[3].id, t: 33, description: "Agradecimento final", owner: "Equipe", kind: "end", conditional: false, condition: "", dependsOn: [] },
        ];
        return d;
      },
    },
    { label: "Exemplo comentado", description: "O exemplo do Mapa de palco migrado: seguidor de linha, dançarino e colisão proposital.", build: () => migrateV1(sampleDoc()) },
  ];
  return (
    <InlineDialog label="Apresentações neste navegador" onClose={onClose}>
      <div className="modal-box max-w-3xl">
        <h3 className="text-lg font-bold">Apresentações neste navegador</h3>
        <p className="text-sm opacity-70">Gratuito e sem conta: tudo fica salvo localmente. Exporte o JSON para levar a outro computador.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {templates.map((t) => (
            <button
              key={t.label}
              className="rounded-box border border-base-300 p-3 text-left text-sm hover:border-primary"
              onClick={async () => {
                const d = t.build();
                await saveShow(d);
                open(d.id);
              }}
            >
              <div className="font-semibold">+ {t.label}</div>
              <div className="text-xs opacity-60">{t.description}</div>
            </button>
          ))}
        </div>
        <ul className="mt-4 max-h-80 divide-y divide-base-300 overflow-auto">
          {list === null && (
            <li className="py-3 text-center">
              <span className="loading loading-spinner loading-sm" />
            </li>
          )}
          {list?.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1">
                {renaming?.id === s.id ? (
                  <form
                    className="flex gap-1"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (renaming.title.trim()) await saveShow({ ...s, title: renaming.title.trim() });
                      setRenaming(null);
                      refresh();
                    }}
                  >
                    <input className="input input-xs flex-1" autoFocus value={renaming.title} onChange={(e) => setRenaming({ id: s.id, title: e.target.value })} aria-label="Novo nome" />
                    <button className="btn btn-xs btn-primary">OK</button>
                  </form>
                ) : (
                  <div className="font-semibold">
                    {s.title} {s.id === current.id && <span className="badge badge-primary badge-xs">aberta</span>}
                  </div>
                )}
                <div className="text-xs opacity-60">
                  {s.scenes.length} cenas · {fmtClock(showDuration(s))} · {s.participants.length} participantes · palco “{s.stage.snapshot.name}” · {new Date(s.updatedAt).toLocaleString("pt-BR")}
                </div>
              </div>
              <button className="btn btn-xs" onClick={() => open(s.id)}>
                Abrir
              </button>
              <button
                className="btn btn-xs"
                disabled={s.id === current.id}
                title={s.id === current.id ? "Renomeie a apresentação aberta pelo campo de título" : undefined}
                onClick={() => setRenaming({ id: s.id, title: s.title })}
              >
                Renomear
              </button>
              <button
                className="btn btn-xs"
                onClick={async () => {
                  const c = { ...structuredClone(s), id: uid("show-"), title: `${s.title} (cópia)` };
                  await idbPut("shows", c.id, c);
                  refresh();
                }}
              >
                Duplicar
              </button>
              <button
                className="btn btn-ghost btn-xs text-error"
                disabled={s.id === current.id}
                onClick={async () => {
                  if (!(await confirm({ title: `Excluir “${s.title}”?`, message: "A apresentação some deste navegador. Exporte o JSON antes se quiser guardar uma cópia.", confirmLabel: "Excluir", intent: "danger" }))) return;
                  await idbDelete("shows", s.id);
                  refresh();
                }}
              >
                Excluir
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-action">
          <button className="btn btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </InlineDialog>
  );
}

function StagePickerModal({ onClose, onPick }: { onClose: () => void; onPick: (s: StageSpec) => void }) {
  const [list, setList] = useState<StageSpec[] | null>(null);
  useEffect(() => {
    listStages().then(setList);
  }, []);
  return (
    <InlineDialog label="Escolher palco" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">Escolher palco</h3>
        <p className="text-sm opacity-70">Palcos do Design de Palcos salvos neste navegador, ou um palco predefinido. Você revisa o impacto antes de confirmar.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {STAGE_PRESETS.map((p) => (
            <button key={p.id} className="rounded-box border border-base-300 p-3 text-left text-sm hover:border-primary" onClick={() => onPick(p.build())}>
              <div className="font-semibold">{p.label}</div>
              <div className="text-xs opacity-60">{p.description}</div>
            </button>
          ))}
        </div>
        <ul className="mt-3 max-h-72 divide-y divide-base-300 overflow-auto">
          {list?.length === 0 && <li className="py-3 text-sm opacity-60">Nenhum palco criado no Design de Palcos ainda.</li>}
          {list?.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1">
                <div className="font-semibold">{s.name}</div>
                <div className="text-xs opacity-60">
                  {s.stage.width} × {s.stage.depth} mm · {s.objects.length} objetos · rev. {s.revision}
                </div>
              </div>
              <button className="btn btn-xs btn-primary" onClick={() => onPick(s)}>
                Usar
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-action">
          <button className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </InlineDialog>
  );
}

function StageUpdateModal({ impact, next, onClose, onConfirm }: { impact: StageImpact; next: StageSpec; onClose: () => void; onConfirm: () => void }) {
  const bySceneP = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of impact.affected) {
      const k = `${a.sceneTitle} — ${a.participantName}`;
      m.set(k, [...(m.get(k) ?? []), a.reason]);
    }
    return [...m.entries()];
  }, [impact]);
  return (
    <InlineDialog label="Atualizar palco" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">Atualizar palco: {next.name}</h3>
        <p className="text-sm opacity-70">Nada da coreografia é alterado automaticamente. Revise o que mudou e o que pode ser afetado.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-semibold uppercase opacity-60">Mudanças no palco ({impact.changes.length})</div>
            <ul className="max-h-60 overflow-auto text-xs">
              {impact.changes.length === 0 && <li className="opacity-60">Nenhuma diferença.</li>}
              {impact.changes.map((c) => (
                <li key={`${c.area}-${c.id}`} className="py-0.5">
                  <span className={`badge badge-xs mr-1 ${c.kind === "added" ? "badge-success" : c.kind === "removed" ? "badge-error" : "badge-warning"}`}>{CHANGE_LABEL[c.kind]}</span>
                  {c.area}: {c.name}
                  {c.fields.length ? <span className="opacity-50"> ({c.fields.slice(0, 4).join(", ")})</span> : null}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase opacity-60">Podem ser afetados ({bySceneP.length})</div>
            <ul className="max-h-60 overflow-auto text-xs">
              {bySceneP.length === 0 && <li className="text-success">Nenhuma trajetória passa pelas áreas alteradas.</li>}
              {bySceneP.map(([k, reasons]) => (
                <li key={k} className="py-0.5">
                  <b>{k}</b>
                  <span className="block opacity-70">{[...new Set(reasons)].join("; ")}</span>
                </li>
              ))}
              {impact.orphans.map((o) => (
                <li key={o.participantId} className="py-0.5 text-warning">
                  {o.name}: o objeto/posição de origem não existe mais (o participante é mantido).
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="modal-action">
          <button className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-sm btn-primary" onClick={onConfirm}>
            Confirmar atualização
          </button>
        </div>
      </div>
    </InlineDialog>
  );
}
