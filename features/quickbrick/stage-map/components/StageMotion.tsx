"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  Building2,
  Clapperboard,
  Diamond,
  Download,
  Eye,
  FileJson,
  FolderOpen,
  History,
  Maximize2,
  MonitorPlay,
  MousePointer2,
  Music,
  PenLine,
  Play,
  RefreshCw,
  Route,
  Ruler,
  ShieldCheck,
  Timer,
  Upload,
  Users,
  Video,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import type { StageEngine } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { ResizeHandle, usePanelSize } from "@/features/quickbrick/shared/components/stage/layout";
import { BarDivider, DRAG_TYPE, EditorShell, FloatingBar, svgPoint } from "@/features/quickbrick/shared/components/stage/EditorShell";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import VersionsModal from "@/features/quickbrick/shared/components/stage/VersionsModal";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { storeScreenImage } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { designUrl, hardNavigate, listStages, loadStage, saveStage } from "@/features/quickbrick/shared/lib/stage-core/bridge";
import { CHANGE_LABEL } from "@/features/quickbrick/shared/lib/stage-core/diff";
import { sanitizeStageSpec, STAGE_PRESETS, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { base64ToBlob, idbAll, idbDelete, idbGet, idbPut, putBlob, saveVersion } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { sampleDoc } from "@/features/quickbrick/stage-map/lib/stage";
import { applyStage, stageImpact, type StageImpact } from "@/features/quickbrick/stage-map/lib/impact";
import { insertKeyframeAt } from "@/features/quickbrick/stage-map/lib/choreo";
import { legacyStageDocs, migrateAny, migrateV1 } from "@/features/quickbrick/stage-map/lib/migrate";
import { addToCast, defaultShow, fmtClock, newMarker, newScene, participantsFromStage, sanitizeShow, sceneStart, showDuration } from "@/features/quickbrick/stage-map/lib/model";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { obrRules } from "@/features/quickbrick/stage-map/lib/rules";
import { exportPdf, exportScenePng, exportShowJson, PDF_LABEL, screenVideoType, videoSupport, type PdfKind } from "@/features/quickbrick/stage-map/lib/exports";
import Inspector from "@/features/quickbrick/stage-map/components/Inspector";
import { AlertsPanel, AnalyticsPanel, AudioPanel, CuesPanel, ParticipantsPanel, RehearsalLog, ScriptEditor, TechDisplay } from "@/features/quickbrick/stage-map/components/Panels";
import { ProjectorButton, ScreenPanel } from "@/features/quickbrick/stage-map/components/ScreenPanel";
import Stage2D, { type ChoreoTool } from "@/features/quickbrick/stage-map/components/Stage2D";
import Stage3DView from "@/features/quickbrick/stage-map/components/Stage3DView";
import Storyboard, { SceneThumb } from "@/features/quickbrick/stage-map/components/Storyboard";
import { StoreProvider, useClock, useStore, type WorkMode } from "@/features/quickbrick/stage-map/hooks/store";
import Timeline from "@/features/quickbrick/stage-map/components/Timeline";
import { ToolCheckbox, ToolSpinner, ToolTag, toolMenuPanel, toolMenuTitle } from "@/components/kit";
import { IconButton, InlineAlert, Panel, ToolBadge, ToolMenu, ToolButton, ToolInput, Segmented, ToolDialog } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";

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
        <ToolSpinner size="md" />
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

const VIEW_OPTIONS = [
  ["trajectories", "Trajetórias"],
  ["onion", "Poses vizinhas"],
  ["labels", "Nomes"],
  ["alerts", "Alertas"],
  ["grid", "Grade"],
  ["heatmap", "Mapa de calor"],
  ["collisionShapes", "Áreas de colisão"],
  ["snapSpace", "Ímã 50 mm"],
] as const;

const MODES: { id: WorkMode; label: string; hint: string }[] = [
  { id: "direction", label: "Direção", hint: "Organização narrativa e storyboard" },
  { id: "choreo", label: "Coreografia", hint: "Trajetórias e movimentações" },
  { id: "sync", label: "Sincronização", hint: "Timeline, áudio e eventos" },
  { id: "rehearsal", label: "Ensaio", hint: "Reprodução e análise" },
  { id: "script", label: "Roteiro", hint: "Falas, instruções e documentação" },
];

const CHOREO_TOOLS: { id: ChoreoTool; label: string; icon: React.ReactNode; hint: string }[] = [
  { id: "select", label: "Mover", icon: <MousePointer2 />, hint: "Arraste alguém para gravar a posição neste instante." },
  { id: "waypoint", label: "Pontos do caminho", icon: <Route />, hint: "Clique no palco para acrescentar pontos ao participante selecionado." },
  { id: "draw", label: "Desenhar caminho", icon: <PenLine />, hint: "Desenhe a trajetória a partir do instante atual." },
  { id: "measure", label: "Medir", icon: <Ruler />, hint: "Arraste para medir uma distância." },
];

type PanelId = "scenes" | "cast" | "screen" | "audio" | "cues" | "alerts" | "tech";
type CenterView = "2d" | "3d" | "split";

function Workstation({ notice }: { notice: string | null }) {
  const st = useStore();
  const { doc, docRef, commit, undo, redo, canUndo, canRedo, mode, setMode, clock, sceneIndex, selection, alerts, view, setView } = st;
  const { addToast } = useToast();
  const mobile = useIsMobile();
  const [saved, setSaved] = useState<"saved" | "saving" | "dirty">("saved");
  const [centerView, setCenterView] = useState<CenterView>("2d");
  const [tool, setTool] = useState<ChoreoTool>("select");
  const [panel, setPanel] = useState<PanelId | "props" | null>(() => (window.innerWidth < 768 ? null : "scenes"));
  const [showView, setShowView] = useState(false);
  const [bottomH, setBottomH] = usePanelSize("motion-bottom", 210, 120, 700);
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
        setPanel("tech");
      } else if (m === "choreo") setPanel("cast");
      else if (m === "sync") setPanel("audio");
      else setPanel(null);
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
      screen: d.screen.filter((x) => !ids.has(x.id)),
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
      const clean = { ...(await storeScreenImage(s)), assets: s.assets.map(({ data: _d, ...a }) => ({ ...a, blobKey: a.blobKey || a.id })) };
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
      for (const a of [...d.audio, ...d.screen, ...(d.stage.snapshot.screenImage ? [d.stage.snapshot.screenImage] : [])]) if (a.data) await putBlob(a.blobKey, base64ToBlob(a.data, a.mime));
      for (const a of d.stage.snapshot.assets) if (a.data) await putBlob(a.blobKey || a.id, base64ToBlob(a.data));
      const { data: _still, ...still } = d.stage.snapshot.screenImage ?? { name: "", blobKey: "", mime: "" };
      d = { ...d, audio: d.audio.map(({ data: _d, ...a }) => a), screen: d.screen.map(({ data: _d, ...a }) => a), stage: { ...d.stage, snapshot: { ...d.stage.snapshot, ...(still.blobKey ? { screenImage: still } : {}), assets: d.stage.snapshot.assets.map(({ data: _d, ...a }) => a) } } };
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

  /** grava o palco 3D ou só o telão, com a música, em tempo real */
  async function recordVideo(what: "stage" | "screen" = "stage") {
    const type = what === "screen" ? screenVideoType() : videoSupport();
    const canvas = what === "screen" ? st.screen.canvas : engine.current?.getCanvas();
    if (!type || !canvas) {
      addToast(type ? "Abra a vista 3D para gravar." : "Este navegador não permite gravar vídeo do canvas.");
      return;
    }
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks()]);
    if (doc.audio.length || doc.screen.some((c) => c.kind === "video" && c.volume > 0)) for (const t of st.audio.recordStream().getAudioTracks()) stream.addTrack(t);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    rec.onstop = () => {
      download(new Blob(chunks, { type }), `${slugify(doc.title, "apresentacao")}${what === "screen" ? "-telao" : ""}.${type.includes("mp4") ? "mp4" : "webm"}`);
      if (what === "screen" && !type.includes("mp4")) addToast("Este navegador grava em WebM. Converta para MP4 antes de levar ao evento.");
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

  const viewSwitch = !mobile && (
    <Segmented
      label="Vista"
      size="xs"
      value={centerView}
      onChange={setCenterView}
      options={[
        { value: "2d", label: "2D" },
        { value: "split", label: "2D + 3D" },
        { value: "3d", label: "3D" },
      ]}
    />
  );
  const flat = centerView !== "3d" || mobile;
  const canvas = (rehearsal: boolean) => (
    <div className={cn("grid h-full min-h-0", centerView === "split" && !mobile ? "grid-cols-2" : "grid-cols-1")}>
      {flat && (
        <div
          className="editor-dots min-h-0 overflow-hidden pb-14"
          onDragOver={(e) => !rehearsal && e.dataTransfer.types.includes(DRAG_TYPE) && e.preventDefault()}
          onDrop={(e) => {
            const at = stage2dSvg.current && svgPoint(stage2dSvg.current, e);
            const key = e.dataTransfer.getData(DRAG_TYPE);
            if (rehearsal || !at || !key) return;
            e.preventDefault();
            const next = addToCast(doc, sceneIndex, key, at);
            if (!next) return;
            commit(next.doc);
            st.select({ kind: "participant", id: next.id });
          }}
        >
          <Stage2D tool={rehearsal ? "select" : tool} svgRef={stage2dSvg} interactive={!rehearsal && !presenting} />
        </div>
      )}
      {centerView !== "2d" && !mobile && (
        <div className="min-h-0 border-l border-base-300">
          <Stage3DView onEngine={onEngine} hideHint {...(rehearsal ? { initialView: "audience" as const } : {})} />
        </div>
      )}
    </div>
  );

  const toolbar = showStageTools ? (
    <div className="flex max-w-full flex-col items-center gap-2">
      {showView && (
        <FloatingBar label="O que mostrar" className="gap-x-4 gap-y-1.5 px-3 py-2">
          {VIEW_OPTIONS.map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center gap-1.5 text-xs">
              <ToolCheckbox size="xs" checked={view[k]} onChange={(e) => setView({ ...view, [k]: e.target.checked })} />
              {l}
            </label>
          ))}
        </FloatingBar>
      )}
      {flat && tool !== "select" && <p className="rounded-md bg-base-content px-2.5 py-1 text-xs text-base-100">{CHOREO_TOOLS.find((t) => t.id === tool)?.hint}</p>}
      <FloatingBar label="Ferramentas">
        {flat && CHOREO_TOOLS.map((t) => <IconButton key={t.id} label={t.label} title={`${t.label}: ${t.hint}`} icon={t.icon} active={tool === t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)} />)}
        {flat && <BarDivider />}
        <ToolButton
          variant="ghost"
          active={view.autoKey}
          aria-pressed={view.autoKey}
          title="Ligado: mover alguém no palco grava a posição neste instante"
          onClick={() => setView({ ...view, autoKey: !view.autoKey })}
        >
          <Diamond size={14} /> Gravar poses
        </ToolButton>
        <IconButton label="O que mostrar" icon={<Eye />} active={showView} aria-expanded={showView} onClick={() => setShowView((v) => !v)} />
        {viewSwitch}
      </FloatingBar>
    </div>
  ) : mode === "rehearsal" ? (
    <FloatingBar label="Ensaio">
      <ToolButton variant="ghost" onClick={() => setPresenting(true)} title="Mostra só a encenação (F)">
        <Maximize2 size={14} /> Tela cheia
      </ToolButton>
      <ToolButton variant="ghost" disabled={recording || !videoSupport()} onClick={() => recordVideo()} title="Grava a apresentação completa em vídeo (WebM)">
        <Video size={14} /> {recording ? "Gravando…" : "Gravar vídeo"}
      </ToolButton>
      {viewSwitch}
    </FloatingBar>
  ) : undefined;

  const center = mode === "direction" ? <Storyboard /> : mode === "script" ? <ScriptEditor /> : canvas(mode === "rehearsal");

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
    <>
      <EditorShell<PanelId>
        id="motion"
        tool="Criador de cenas"
        name={doc.title}
        nameLabel="Título da apresentação"
        onName={(title) => st.live({ ...doc, title })}
        onNameFocus={st.checkpoint}
        saved={saved}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        menus={
          <>
            <ToolMenu
              label="Arquivo"
              items={[
                { label: "Minhas apresentações e modelos", icon: <FolderOpen />, onSelect: () => setModal("projects") },
                { label: "Abrir arquivo", icon: <Upload />, onSelect: () => fileInput.current?.click() },
                { label: "Versões anteriores", icon: <History />, onSelect: () => setModal("versions") },
                { label: "Dados da apresentação", icon: <Clapperboard />, onSelect: () => { st.setSelection([{ kind: "show", id: doc.id }]); if (mobile) setPanel("props"); } },
              ]}
            />
        <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importShowFile(f); e.target.value = ""; }} />
        <input ref={stageInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importStageFile(f); e.target.value = ""; }} />
          </>
        }
        center={<Segmented label="Etapa do trabalho" className="max-w-full overflow-x-auto" value={mode} onChange={changeMode} options={MODES.map((m) => ({ value: m.id, label: m.label, title: m.hint }))} />}
        actions={
          <>
            <ToolBadge tone="paper" className="font-mono">{fmtClock(total)}</ToolBadge>
            <div className="dropdown dropdown-end">
          <ToolButton tabIndex={0} className={sourceNewer ? "border-warning/60 bg-warning/15 hover:border-warning hover:bg-warning/25" : ""}>
            <Building2 size={14} /> Palco
          </ToolButton>
          <ul tabIndex={0} className={cn(toolMenuPanel, "dropdown-content z-40 mt-1 w-72")}>
            <li className={cn(toolMenuTitle, "text-xs")}>{doc.stage.snapshot.name} · rev. {doc.stage.sourceRevision ?? "—"}</li>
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
          <ToolButton tabIndex={0}>
            <Download size={14} /> Exportar
          </ToolButton>
          <ul tabIndex={0} className={cn(toolMenuPanel, "dropdown-content z-40 mt-1 max-h-[70vh] w-72 flex-nowrap overflow-auto")}>
            <li className={cn(toolMenuTitle, "text-xs")}>Projeto</li>
            <li>
              <button onClick={() => exportShowJson(doc, false)}>
                <FileJson size={14} /> JSON (.apresentacao.json)
              </button>
            </li>
            <li>
              <button onClick={() => exportShowJson(doc, true).then(() => addToast("Exportado com áudios, telão e modelos embutidos."))}>
                <FileJson size={14} /> JSON com áudio, telão e modelos
              </button>
            </li>
            <li className={cn(toolMenuTitle, "text-xs")}>PDF</li>
            {(Object.keys(PDF_LABEL) as PdfKind[]).map((k) => (
              <li key={k}>
                <button onClick={() => runWithSceneSvgs((svg) => exportPdf(k, docRef.current, alerts, svg))}>{PDF_LABEL[k]}</button>
              </li>
            ))}
            <li className={cn(toolMenuTitle, "text-xs")}>Imagens</li>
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
            <li className={cn(toolMenuTitle, "text-xs")}>Vídeo</li>
            <li>
              <button disabled={!videoSupport() || recording} onClick={() => { changeMode("rehearsal"); setTimeout(() => recordVideo(), 400); }}>
                <Video size={14} /> Gravação da simulação {videoSupport() ? "(WebM)" : "(não suportado aqui)"}
              </button>
            </li>
            <li>
              <button disabled={!videoSupport() || recording || !doc.screen.length} onClick={() => recordVideo("screen")}>
                <MonitorPlay size={14} /> Telão com a música
              </button>
            </li>
          </ul>
        </div>
            <ToolButton variant="primary" onClick={() => setPresenting(true)} title="Mostra só a encenação (F)">
              <Play size={14} /> Apresentar
            </ToolButton>
          </>
        }
        rail={[
          { id: "scenes", label: "Cenas", icon: <Clapperboard />, panel: () => <Storyboard compact /> },
          { id: "cast", label: "Elenco", icon: <Users />, panel: () => <ParticipantsPanel /> },
          { id: "screen", label: "Telão", icon: <MonitorPlay />, panel: () => <ScreenPanel recording={recording} onRecord={() => recordVideo("screen")} /> },
          { id: "audio", label: "Música", icon: <Music />, panel: () => <AudioPanel /> },
          { id: "cues", label: "Deixas", icon: <BellRing />, panel: () => <CuesPanel /> },
          { id: "alerts", label: "Conferir", icon: <ShieldCheck />, count: seriousAlerts || undefined, panel: () => <AlertsPanel /> },
          {
            id: "tech",
            label: "Ensaio",
            icon: <Timer />,
            panel: () => (
              <div className="space-y-2 p-2">
                <Panel title="Ao vivo" collapsible padded={false}><TechDisplay /></Panel>
                <Panel title="Registro de ensaios" collapsible defaultOpen={false} padded={false}><RehearsalLog /></Panel>
                <Panel title="Análise" collapsible defaultOpen={false} padded={false}><AnalyticsPanel /></Panel>
              </div>
            ),
          },
        ]}
        open={panel}
        onOpen={setPanel}
        inspector={<Inspector />}
        toolbar={toolbar}
        notice={sourceNewer && (
          <InlineAlert
            type="warning"
            className="m-2"
            action={
              <ToolButton size="xs" onClick={() => reviewStage(sourceNewer)}>
                Revisar e atualizar
              </ToolButton>
            }
          >
            O palco “{sourceNewer.name}” mudou no Design de palcos. A coreografia não muda sozinha.
          </InlineAlert>
        )}
        bottom={
          <>
            {!mobile && <ResizeHandle dir="y" value={bottomH} label="Redimensionar linha do tempo" onDelta={(d) => setBottomH(bottomH - d)} />}
            <div className="shrink-0 border-t border-base-300 bg-base-100" style={{ height: mobile ? 150 : mode === "sync" ? Math.max(bottomH, 340) : mode === "direction" || mode === "script" ? Math.min(bottomH, 170) : bottomH }}>
              <Timeline expanded={mode === "sync"} />
            </div>
          </>
        }
      >
        <div className={cn("h-full min-h-0", (mode === "direction" || mode === "script") && "overflow-auto bg-base-100")}>{center}</div>
      </EditorShell>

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
          <InlineAlert>
            <ToolSpinner /> Gerando exportação…
          </InlineAlert>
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
    </>
  );
}

function PresenterBar({ onExit }: { onExit: () => void }) {
  const { clock, doc } = useStore();
  const { t, playing } = useClock();
  return (
    <div className="flex items-center gap-3 bg-black/80 px-4 py-2 text-white">
      <ToolButton variant="primary" onClick={() => clock.toggle()}>
        {playing ? "Pausar" : "Reproduzir"}
      </ToolButton>
      <span className="font-mono">
        {fmtClock(t)} / {fmtClock(showDuration(doc))}
      </span>
      <span className="flex-1 truncate opacity-70">{doc.title}</span>
      <ProjectorButton onDark />
      <ToolButton variant="ghost" className="text-white" onClick={onExit}>
        Sair (Esc)
      </ToolButton>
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
    <ToolDialog
      open
      size="xl"
      onClose={onClose}
      title="Apresentações neste navegador"
      description="Gratuito e sem conta: tudo fica salvo localmente. Exporte o JSON para levar a outro computador."
      footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}
    >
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
              <ToolSpinner />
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
                    <ToolInput className="h-7 text-xs flex-1" autoFocus value={renaming.title} onChange={(e) => setRenaming({ id: s.id, title: e.target.value })} aria-label="Novo nome" />
                    <ToolButton variant="primary" size="xs" type="submit">OK</ToolButton>
                  </form>
                ) : (
                  <div className="font-semibold">
                    {s.title} {s.id === current.id && <ToolBadge tone="primary" className="h-4 px-1 text-[10px]">aberta</ToolBadge>}
                  </div>
                )}
                <div className="text-xs opacity-60">
                  {s.scenes.length} cenas · {fmtClock(showDuration(s))} · {s.participants.length} participantes · palco “{s.stage.snapshot.name}” · {new Date(s.updatedAt).toLocaleString("pt-BR")}
                </div>
              </div>
              <ToolButton size="xs" onClick={() => open(s.id)}>
                Abrir
              </ToolButton>
              <ToolButton
                size="xs"
                disabled={s.id === current.id}
                title={s.id === current.id ? "Renomeie a apresentação aberta pelo campo de título" : undefined}
                onClick={() => setRenaming({ id: s.id, title: s.title })}
              >
                Renomear
              </ToolButton>
              <ToolButton
                size="xs"
                onClick={async () => {
                  const c = { ...structuredClone(s), id: uid("show-"), title: `${s.title} (cópia)` };
                  await idbPut("shows", c.id, c);
                  refresh();
                }}
              >
                Duplicar
              </ToolButton>
              <ToolButton
                variant="ghost" size="xs" className="text-error"
                disabled={s.id === current.id}
                onClick={async () => {
                  if (!(await confirm({ title: `Excluir “${s.title}”?`, message: "A apresentação some deste navegador. Exporte o JSON antes se quiser guardar uma cópia.", confirmLabel: "Excluir", intent: "danger" }))) return;
                  await idbDelete("shows", s.id);
                  refresh();
                }}
              >
                Excluir
              </ToolButton>
            </li>
          ))}
        </ul>
    </ToolDialog>
  );
}

function StagePickerModal({ onClose, onPick }: { onClose: () => void; onPick: (s: StageSpec) => void }) {
  const [list, setList] = useState<StageSpec[] | null>(null);
  useEffect(() => {
    listStages().then(setList);
  }, []);
  return (
    <ToolDialog
      open
      size="lg"
      onClose={onClose}
      title="Escolher palco"
      description="Palcos do Design de Palcos salvos neste navegador, ou um palco predefinido. Você revisa o impacto antes de confirmar."
      footer={<ToolButton onClick={onClose}>Cancelar</ToolButton>}
    >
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
              <ToolButton variant="primary" size="xs" onClick={() => onPick(s)}>
                Usar
              </ToolButton>
            </li>
          ))}
        </ul>
    </ToolDialog>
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
    <ToolDialog
      open
      size="lg"
      onClose={onClose}
      title={`Atualizar palco: ${next.name}`}
      description="Nada da coreografia é alterado automaticamente. Revise o que mudou e o que pode ser afetado."
      footer={
        <>
          <ToolButton onClick={onClose}>Cancelar</ToolButton>
          <ToolButton variant="primary" onClick={onConfirm}>Confirmar atualização</ToolButton>
        </>
      }
    >
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-semibold uppercase opacity-60">Mudanças no palco ({impact.changes.length})</div>
            <ul className="max-h-60 overflow-auto text-xs">
              {impact.changes.length === 0 && <li className="opacity-60">Nenhuma diferença.</li>}
              {impact.changes.map((c) => (
                <li key={`${c.area}-${c.id}`} className="py-0.5">
                  <ToolTag tone={c.kind === "added" ? "success" : c.kind === "removed" ? "error" : "warning"} className="h-4 px-1 text-[10px] mr-1">{CHANGE_LABEL[c.kind]}</ToolTag>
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
    </ToolDialog>
  );
}
