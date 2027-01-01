"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Grid3x3,
  Layers,
  LayoutTemplate,
  Magnet,
  Shapes,
  ShieldCheck,
  Trash2,
  Box,
  Circle,
  Clapperboard,
  Columns2,
  Download,
  Eraser,
  FileJson,
  FolderOpen,
  History,
  Lightbulb,
  MapPin,
  Move3d,
  MousePointer2,
  Pencil,
  Redo2,
  Ruler,
  RotateCw,
  Scale3d,
  Spline,
  Square,
  Type,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { ListItem, ToolEmpty, ToolScope, useToolConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { defaultProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { useStillScreen } from "@/features/quickbrick/shared/components/stage/StillScreen";
import { storeScreenImage } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { useUndoable, useUndoShortcuts } from "@/lib/hooks/useUndoable";
import PathEditor, { type Mode, type Selection } from "@/features/quickbrick/arena-builder/components/PathEditor";
import Viewport3D from "@/features/quickbrick/shared/components/stage/Viewport3D";
import type { DynamicActor, StageEngine, GizmoMode } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { formatOf, suggestUnitScale, validateModelFile } from "@/features/quickbrick/shared/lib/stage3d/model-file";
import { BarDivider, DRAG_TYPE, EditorShell, FloatingBar, svgPoint } from "@/features/quickbrick/shared/components/stage/EditorShell";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { emptyTile } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { StageAsset, StageObject, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { deleteStage, hardNavigate, lastStageId, listStages, loadStage, motionUrl, saveStage } from "@/features/quickbrick/shared/lib/stage-core/bridge";
import { OBJECT_LIBRARY, type ObjectTemplate } from "@/features/quickbrick/shared/lib/stage-core/library";
import { bumpRevision, defaultStageSpec, objectFromTemplate, sanitizeStageSpec, STAGE_PRESETS, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { base64ToBlob, fmtBytes, putBlob, saveVersion } from "@/features/quickbrick/shared/lib/stage-core/storage";
import VersionsModal from "@/features/quickbrick/shared/components/stage/VersionsModal";
import { verifyStage } from "@/features/quickbrick/shared/lib/stage-core/verify";
import { ChecksPanel, LayersPanel, LibraryPanel, PropertiesPanel } from "@/features/quickbrick/stage-design/components/DesignPanels";
import { exportCutCsv, exportPlanPdf, exportPlanPng, exportStageJson } from "@/features/quickbrick/stage-design/lib/exports";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import PlanEditor2D, { translateSel, type DesignTool, type Sel } from "@/features/quickbrick/stage-design/components/PlanEditor2D";
import { ToolCheckbox, ToolSelectBox, ToolSpinner, ToolTag, ToolToggle, toolGroup, toolMenuPanel } from "@/components/kit";
import { IconButton, InlineAlert, ToolBadge, ToolButton, ToolInput, ToolMenu, Segmented, ToolDialog } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";

const TOOLS: { id: DesignTool; label: string; icon: React.ReactNode; hint: string }[] = [
  { id: "select", label: "Selecionar", icon: <MousePointer2 size={15} />, hint: "Clique para selecionar, arraste para mover, Shift soma à seleção, arraste no vazio para selecionar em área." },
  { id: "tape", label: "Fita", icon: <Spline size={15} />, hint: "Clique ponto a ponto; duplo clique ou Enter termina." },
  { id: "rect", label: "Área", icon: <Square size={15} />, hint: "Arraste para marcar uma área retangular no piso." },
  { id: "circle", label: "Círculo", icon: <Circle size={15} />, hint: "Arraste do centro para fora." },
  { id: "cross", label: "Marca X", icon: <X size={15} />, hint: "Clique para marcar uma posição." },
  { id: "text", label: "Texto", icon: <Type size={15} />, hint: "Clique para escrever no piso." },
  { id: "pen", label: "Lápis", icon: <Pencil size={15} />, hint: "Desenho livre." },
  { id: "eraser", label: "Borracha", icon: <Eraser size={15} />, hint: "Apaga marcações e desenhos." },
  { id: "start", label: "Início", icon: <MapPin size={15} />, hint: "Marca a posição inicial de um robô ou ator." },
  { id: "light", label: "Refletor", icon: <Lightbulb size={15} />, hint: "Clique onde o refletor deve iluminar." },
  { id: "measure", label: "Medir", icon: <Ruler size={15} />, hint: "Arraste para medir distâncias." },
];

/** arenas salvas no Criador de Arenas deste navegador (para importar a pista) */
function arenaLibrary() {
  return createLibrary<Project>(window.localStorage, {
    ns: "obr-arena-builder",
    legacyKey: "obr-arena-builder:v1",
    sanitize: sanitizeProject,
    fallback: defaultProject,
    nameOf: (p) => p.name,
  });
}

const INK = ["#111827", "#f59e0b", "#ef4444", "#22c55e", "#3b82f6", "#a855f7", "#ffffff"];

type PanelId = "library" | "models" | "uploads" | "layers" | "checks";
type ViewMode = "2d" | "3d" | "split";

export default function StageDesigner() {
  const [boot, setBoot] = useState<StageSpec | null>(null);
  useEffect(() => {
    (async () => {
      const id = new URLSearchParams(window.location.search).get("stage") ?? (await lastStageId());
      const s = (id && (await loadStage(id))) || defaultStageSpec();
      setBoot(s);
    })();
  }, []);
  if (!boot) return <div className="flex h-[60vh] items-center justify-center"><ToolSpinner size="md" /></div>;
  return <Designer key={boot.id} initial={boot} />;
}

function Designer({ initial }: { initial: StageSpec }) {
  const { value: spec, ref: specRef, live, commit, checkpoint, undo, redo, canUndo, canRedo } = useUndoable<StageSpec>(initial);
  const still = useStillScreen(spec.screenImage);
  const { addToast } = useToast();
  const mobile = useIsMobile();
  const [tab, setTab] = useState<"stage" | "track">("stage");
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [tool, setTool] = useState<DesignTool>("select");
  const [template, setTemplate] = useState<ObjectTemplate | null>(null);
  const [ink, setInk] = useState({ color: "#f59e0b", width: 50 });
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const [selection, setSelection] = useState<Sel[]>([]);
  const [leftTab, setLeftTab] = useState<PanelId | "props" | null>(() => (window.innerWidth < 768 ? null : "library"));
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>("translate");
  const [edit3d, setEdit3d] = useState(true);
  const [saved, setSaved] = useState<"saved" | "saving" | "dirty">("saved");
  const [modal, setModal] = useState<null | "projects" | "versions" | "model">(null);
  const [arenaPick, setArenaPick] = useState<LibraryItem[] | null>(null);
  const planSvg = useRef<SVGSVGElement | null>(null);
  const engine = useRef<StageEngine | null>(null);

  // pista
  const [trackSel, setTrackSel] = useState<Selection | null>(null);
  const [trackMode, setTrackMode] = useState<Mode>("select");
  const [brush, setBrush] = useState<Tile>({ ...emptyTile(), shape: "straight" });
  const trackSvg = useRef<SVGSVGElement | null>(null);
  const commitTrack = useCallback((p: Project) => commit({ ...specRef.current, track: p }), [commit, specRef]);
  const liveTrack = useCallback((p: Project) => live({ ...specRef.current, track: p }), [live, specRef]);

  useUndoShortcuts(undo, redo);

  /* ------------------------------ salvamento ------------------------------ */
  const lastSaved = useRef(JSON.stringify({ ...initial, revision: 0, updatedAt: "" }));
  useEffect(() => {
    const content = JSON.stringify({ ...spec, revision: 0, updatedAt: "" });
    if (content === lastSaved.current) return;
    setSaved("dirty");
    const id = setTimeout(async () => {
      setSaved("saving");
      const next = bumpRevision(specRef.current);
      lastSaved.current = JSON.stringify({ ...next, revision: 0, updatedAt: "" });
      await saveStage(next);
      live(next);
      setSaved("saved");
    }, 600);
    return () => clearTimeout(id);
  }, [spec, live, specRef]);

  // versão automática a cada 5 minutos com alterações
  useEffect(() => {
    const id = setInterval(() => saveVersion("stage", specRef.current.id, specRef.current, "Automática", true), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [specRef]);

  // seleção válida
  const valid = selection.filter((s) =>
    s.kind === "object" ? spec.objects.some((o) => o.id === s.id) : s.kind === "marking" ? spec.markings.some((o) => o.id === s.id) : s.kind === "drawing" ? spec.drawings.some((o) => o.id === s.id) : s.kind === "light" ? spec.lights.some((o) => o.id === s.id) : spec.startPositions.some((o) => o.id === s.id),
  );

  const checks = useMemo(() => verifyStage(spec), [spec]);

  /* ------------------------------ ações ------------------------------ */
  const deleteSel = useCallback(() => {
    const s = specRef.current;
    const ids = new Set(valid.map((x) => x.id));
    commit({
      ...s,
      objects: s.objects.filter((o) => !ids.has(o.id) || o.locked),
      markings: s.markings.filter((o) => !ids.has(o.id)),
      drawings: s.drawings.filter((o) => !ids.has(o.id)),
      lights: s.lights.filter((o) => !ids.has(o.id)),
      startPositions: s.startPositions.filter((o) => !ids.has(o.id)),
    });
    setSelection([]);
  }, [valid, commit, specRef]);

  const duplicateSel = useCallback(() => {
    const s = specRef.current;
    const map = new Map<string, string>();
    const off = 150;
    const groupMap = new Map<string, string>();
    const objects = s.objects
      .filter((o) => valid.some((x) => x.kind === "object" && x.id === o.id))
      .map((o) => {
        const id = uid("obj-");
        map.set(o.id, id);
        const groupId = o.groupId ? (groupMap.get(o.groupId) ?? groupMap.set(o.groupId, uid("grp-")).get(o.groupId)!) : null;
        return { ...o, id, groupId, name: `${o.name} (cópia)`, x: o.x + off, y: o.y + off, locked: false };
      });
    const markings = s.markings.filter((m) => valid.some((x) => x.id === m.id)).map((m) => ({ ...m, id: uid("mk-"), points: m.points.map((p) => ({ x: p.x + off, y: p.y + off })) }));
    const drawings = s.drawings.filter((m) => valid.some((x) => x.id === m.id)).map((m) => ({ ...m, id: uid("dr-"), points: m.points.map((p) => ({ x: p.x + off, y: p.y + off })) }));
    const starts = s.startPositions.filter((m) => valid.some((x) => x.id === m.id)).map((m) => ({ ...m, id: uid("start-"), label: `${m.label}′`, x: m.x + off, y: m.y + off }));
    const lights = s.lights.filter((m) => valid.some((x) => x.id === m.id)).map((m) => ({ ...m, id: uid("light-"), name: `${m.name} (cópia)`, position: { ...m.position, x: m.position.x + off }, target: { ...m.target, x: m.target.x + off } }));
    commit({ ...s, objects: [...s.objects, ...objects], markings: [...s.markings, ...markings], drawings: [...s.drawings, ...drawings], startPositions: [...s.startPositions, ...starts], lights: [...s.lights, ...lights] });
    setSelection([
      ...objects.map((o) => ({ kind: "object" as const, id: o.id })),
      ...markings.map((o) => ({ kind: "marking" as const, id: o.id })),
      ...drawings.map((o) => ({ kind: "drawing" as const, id: o.id })),
      ...starts.map((o) => ({ kind: "start" as const, id: o.id })),
      ...lights.map((o) => ({ kind: "light" as const, id: o.id })),
    ]);
  }, [valid, commit, specRef]);

  // teclado
  useEffect(() => {
    if (tab !== "stage") return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      const k = e.key;
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSel();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "g") {
        e.preventDefault();
        const s = specRef.current;
        const ids = new Set(valid.filter((x) => x.kind === "object").map((x) => x.id));
        if (ids.size < 2) return;
        const objs = s.objects.filter((o) => ids.has(o.id));
        const grouped = objs.every((o) => o.groupId && o.groupId === objs[0].groupId);
        const gid = grouped ? null : uid("grp-");
        commit({ ...s, objects: s.objects.map((o) => (ids.has(o.id) ? { ...o, groupId: gid } : o)) });
        addToast(grouped ? "Grupo desfeito." : "Objetos agrupados.");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "a") {
        e.preventDefault();
        setSelection(specRef.current.objects.map((o) => ({ kind: "object", id: o.id })));
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === "Escape") {
        setSelection([]);
        setTool("select");
        setTemplate(null);
        return;
      }
      if (!valid.length) return;
      if (k === "Delete" || k === "Backspace") {
        e.preventDefault();
        deleteSel();
        return;
      }
      const st = e.shiftKey ? 100 : 10;
      const dir: Record<string, [number, number]> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] };
      if (dir[k]) {
        e.preventDefault();
        commit(translateSel(specRef.current, valid, dir[k][0], dir[k][1]));
      } else if (k === "r" || k === "R") {
        const ids = new Set(valid.map((x) => x.id));
        const s = specRef.current;
        commit({ ...s, objects: s.objects.map((o) => (ids.has(o.id) && !o.locked ? { ...o, rot: (o.rot + (e.shiftKey ? -15 : 15) + 360) % 360 } : o)) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, valid, commit, deleteSel, duplicateSel, specRef, addToast]);

  /* ------------------------------ 3D ------------------------------ */
  // posições iniciais com robô do Criador de Robôs aparecem no 3D
  const robots = useMemo<DynamicActor[]>(
    () =>
      spec.startPositions.flatMap((s) =>
        s.kind === "robot" && s.robot
          ? [
              {
                id: s.id,
                name: s.label,
                kind: "robot-mobile",
                robotModel: "two-wheel",
                avatar: "",
                color: s.color,
                ...robotFootprint(s.robot),
                robot: s.robot,
                x: s.x,
                y: s.y,
                z: 0,
                angle: s.angle,
                scale: 1,
                opacity: 1,
                assetId: null,
                alert: false,
                pose: { anim: null, phase: 0, speed: 0, arm: 0, claw: 0, turret: 0, led: null },
              },
            ]
          : [],
      ),
    [spec.startPositions],
  );
  const first = valid[0];
  const gizmoId = edit3d && valid.length === 1 && (first.kind === "object" || first.kind === "light") ? first.id : null;
  const gizmoKind = first?.kind === "light" ? "light" : "object";
  const gizmo = useMemo(() => (gizmoId ? { id: gizmoId, kind: gizmoKind as "object" | "light", mode: gizmoMode, snap } : null), [gizmoId, gizmoKind, gizmoMode, snap]);
  const onTransform = useCallback(
    (id: string, kind: string, patch: { x?: number; y?: number; z?: number; rot?: number; scale?: number }, final: boolean) => {
      const s = specRef.current;
      if (!final && !dragStarted.current) {
        checkpoint();
        dragStarted.current = true;
      }
      if (final) dragStarted.current = false;
      if (kind === "object") live({ ...s, objects: s.objects.map((o) => (o.id === id ? { ...o, x: patch.x!, y: patch.y!, z: Math.max(0, patch.z!), rot: ((patch.rot! % 360) + 360) % 360, scale: Math.max(0.01, patch.scale!) } : o)) });
      else if (kind === "light") live({ ...s, lights: s.lights.map((l) => (l.id === id ? { ...l, position: { x: patch.x!, y: patch.y!, z: patch.z! } } : l)) });
    },
    [live, checkpoint, specRef],
  );
  const dragStarted = useRef(false);

  /* ------------------------------ importação ------------------------------ */
  const jsonInput = useRef<HTMLInputElement>(null);
  const modelInput = useRef<HTMLInputElement>(null);
  const [pendingModel, setPendingModel] = useState<{ file: File; format: NonNullable<ReturnType<typeof formatOf>>; raw: { x: number; y: number; z: number }; tris: number; scale: number; warnings: string[] } | null>(null);

  async function importJson(file: File) {
    try {
      const raw = JSON.parse(await file.text());
      const s = sanitizeStageSpec(raw);
      if (!s) throw new Error();
      // modelos embutidos voltam para o IndexedDB
      for (const a of s.assets) if (a.data) await putBlob(a.blobKey || a.id, base64ToBlob(a.data));
      const assets = s.assets.map(({ data: _d, ...a }) => ({ ...a, blobKey: a.blobKey || a.id }));
      const clean = await storeScreenImage(s);
      const exists = await loadStage(s.id);
      const next = exists ? { ...clean, assets, id: uid("stage-"), name: `${s.name} (importado)` } : { ...clean, assets };
      await saveStage(next);
      hardNavigate(`?stage=${encodeURIComponent(next.id)}`);
    } catch {
      addToast("Arquivo inválido: não parece um projeto do Design de Palcos.");
    }
  }

  async function chooseModel(file: File) {
    const err = validateModelFile(file);
    if (err) return addToast(err);
    const format = formatOf(file.name)!;
    try {
      const { parseModel } = await import("@/features/quickbrick/shared/lib/stage3d/models");
      const info = await parseModel(await file.arrayBuffer(), format);
      if (info.triangles > 400_000) return addToast(`Modelo complexo demais (${info.triangles.toLocaleString("pt-BR")} triângulos). Simplifique para até 400 mil.`);
      setPendingModel({ file, format, raw: info.rawSize, tris: info.triangles, scale: suggestUnitScale(format, info.rawSize), warnings: info.warnings });
      setModal("model");
    } catch (e) {
      addToast(`Não foi possível ler o modelo: ${e instanceof Error ? e.message : "arquivo inválido"}`);
    }
  }

  async function confirmModel() {
    if (!pendingModel) return;
    const { file, format, raw, tris, scale } = pendingModel;
    const id = uid("asset-");
    await putBlob(id, file);
    const size = { x: raw.x * scale, y: raw.y * scale, z: raw.z * scale };
    const asset: StageAsset = { id, name: file.name, format, bytes: file.size, triangles: tris, size, unitScale: scale, blobKey: id };
    const s = specRef.current;
    const o: StageObject = {
      ...objectFromTemplate({ key: "model", label: file.name.replace(/\.[^.]+$/, ""), category: "cenografia", kind: "model", w: size.x, d: size.y, h: size.z, color: "#94a3b8", material: "matte", collision: "box" }, { x: s.stage.width / 2, y: s.stage.depth / 2 }),
      assetId: id,
      texture: "none",
    };
    commit({ ...s, assets: [...s.assets, asset], objects: [...s.objects, o] });
    setSelection([{ kind: "object", id: o.id }]);
    setPendingModel(null);
    setModal(null);
    addToast("Modelo importado. A colisão usa uma caixa simplificada.");
  }

  /* ------------------------------ pista do Criador de Arenas ------------------------------ */
  function importArena() {
    try {
      const lib = arenaLibrary();
      const items = lib.list().filter((it) => lib.load(it.id)?.boards.some((b) => b.tiles.some((tl) => tl.shape !== "empty")));
      if (!items.length) return addToast("Nenhum percurso salvo no Criador de Arenas deste navegador.");
      setArenaPick(items);
    } catch {
      addToast("Não foi possível ler o Criador de Arenas.");
    }
  }
  function takeArena(id: string) {
    const p = arenaLibrary().load(id);
    setArenaPick(null);
    if (!p) return;
    commit({ ...specRef.current, track: p, trackVisible: true });
    addToast(`Percurso “${p.name}” importado do Criador de Arenas. A sala de resgate fica de fora.`);
  }

  /* ------------------------------ exportações ------------------------------ */
  const ensurePlan = () => {
    if (!planSvg.current) {
      addToast("Abra a vista 2D para exportar a planta.");
      return null;
    }
    return planSvg.current;
  };

  async function goToMotion() {
    const next = bumpRevision(specRef.current);
    lastSaved.current = JSON.stringify({ ...next, revision: 0, updatedAt: "" });
    await saveStage(next);
    hardNavigate(motionUrl(next.id));
  }

  function addTemplateCenter(t: ObjectTemplate) {
    const s = specRef.current;
    const o = objectFromTemplate(t, { x: s.stage.width / 2, y: s.stage.depth / 2 });
    commit({ ...s, objects: [...s.objects, o] });
    setSelection([{ kind: "object", id: o.id }]);
  }

  const show2d = viewMode !== "3d" || mobile;
  const show3d = viewMode !== "2d" && !mobile;
  const curTool = TOOLS.find((t) => t.id === tool);

  const onDrop = (e: React.DragEvent) => {
    const t = OBJECT_LIBRARY.find((x) => x.key === e.dataTransfer.getData(DRAG_TYPE));
    const at = planSvg.current && svgPoint(planSvg.current, e);
    if (!t || !at) return;
    e.preventDefault();
    const s = specRef.current;
    const o = objectFromTemplate(t, { x: Math.max(0, Math.min(s.stage.width, at.x)), y: Math.max(0, Math.min(s.stage.depth, at.y)) });
    commit({ ...s, objects: [...s.objects, o] });
    setSelection([{ kind: "object", id: o.id }]);
    setTool("select");
  };
  const toolButton = (t: (typeof TOOLS)[number]) => (
    <IconButton key={t.id} label={t.label} title={`${t.label}: ${t.hint}`} icon={t.icon} active={tool === t.id} aria-pressed={tool === t.id} onClick={() => { setTool(t.id); setTemplate(null); }} />
  );
  const picked = valid.filter((x) => x.kind === "object");
  const pending = checks.filter((c) => c.level !== "info").length;

  return (
    <>
      <EditorShell<PanelId>
        id="design"
        tool="Design de palcos"
        name={spec.name}
        nameLabel="Nome do palco"
        onName={(name) => live({ ...spec, name })}
        onNameFocus={checkpoint}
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
                { label: "Meus palcos e modelos", icon: <FolderOpen />, onSelect: () => setModal("projects") },
                { label: "Abrir arquivo", icon: <Upload />, onSelect: () => jsonInput.current?.click() },
                { label: "Versões anteriores", icon: <History />, onSelect: () => setModal("versions") },
              ]}
            />
        <input ref={jsonInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
        <input ref={modelInput} type="file" accept=".glb,.gltf,.stl,.obj" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) chooseModel(f); e.target.value = ""; }} />
          </>
        }
        center={
          <Segmented
            label="Área de trabalho"
            value={tab}
            onChange={setTab}
            options={[
              { value: "stage", label: "Cenário" },
              { value: "track", label: "Pistas" },
            ]}
          />
        }
        actions={
          <>
            <div className="dropdown dropdown-end">
          <ToolButton tabIndex={0}>
            <Download size={14} /> Exportar
          </ToolButton>
          <ul tabIndex={0} className={cn(toolMenuPanel, "dropdown-content z-30 mt-1 w-64")}>
            <li>
              <button onClick={() => exportStageJson(spec, false)}>
                <FileJson size={14} /> Projeto (.palco.json)
              </button>
            </li>
            <li>
              <button onClick={() => exportStageJson(spec, true)} disabled={!spec.assets.length && !spec.screenImage}>
                <FileJson size={14} /> Projeto com modelos e imagem do telão
              </button>
            </li>
            <li>
              <button onClick={() => { const s = ensurePlan(); if (s) exportPlanPng(s, spec).catch(() => addToast("Falha ao gerar PNG.")); }}>Planta em PNG</button>
            </li>
            <li>
              <button onClick={() => { const s = ensurePlan(); if (s) exportPlanPdf(s, spec, checks, engine.current?.screenshot() ?? null).catch(() => addToast("Falha ao gerar PDF.")); }}>Planta técnica em PDF</button>
            </li>
            <li>
              <button onClick={() => exportCutCsv(spec.objects, spec.name)} disabled={!spec.objects.length}>Lista de corte (.csv)</button>
            </li>
            <li>
              <button
                disabled={!show3d}
                onClick={() => {
                  const url = engine.current?.screenshot(2);
                  if (url) fetch(url).then((r) => r.blob()).then((b) => download(b, `${slugify(spec.name, "palco")}-3d.png`));
                }}
              >
                Captura da perspectiva 3D
              </button>
            </li>
            <li>
              <button disabled={!show3d} onClick={() => engine.current?.exportGLB().then((b) => download(b, `${slugify(spec.name, "palco")}.glb`)).catch(() => addToast("Falha ao exportar GLB."))}>
                Modelo 3D (GLB)
              </button>
            </li>
          </ul>
        </div>
            <ToolButton variant="primary" onClick={goToMotion}>
              <Clapperboard size={14} /> Criar cenas
            </ToolButton>
          </>
        }
        rail={tab === "track" ? [] : [
          {
            id: "library",
            label: "Itens",
            icon: <Shapes />,
            panel: () => (
              <LibraryPanel
                armed={tool === "place" ? template?.key ?? null : null}
                onArm={(t) => {
                  setTemplate(t);
                  setTool(t ? "place" : "select");
                }}
                onAddCenter={addTemplateCenter}
              />
            ),
          },
          {
            id: "models",
            label: "Modelos",
            icon: <LayoutTemplate />,
            panel: () => (
              <div className="grid gap-2 p-3">
                {STAGE_PRESETS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="rounded-lg border border-base-300 p-3 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                    onClick={async () => {
                      const s = t.build();
                      await saveStage(s);
                      hardNavigate(`?stage=${encodeURIComponent(s.id)}`);
                    }}
                  >
                    <span className="block text-[13px] font-semibold">{t.label}</span>
                    <span className="block text-xs text-base-content/60">{t.description}</span>
                  </button>
                ))}
                <p className="text-xs text-base-content/60">Abre um palco novo. O atual continua em Arquivo.</p>
              </div>
            ),
          },
          {
            id: "uploads",
            label: "Uploads",
            icon: <Upload />,
            panel: () => (
              <div className="space-y-3 p-3">
                <ToolButton variant="primary" className="w-full" onClick={() => modelInput.current?.click()}>
                  <Upload size={14} /> Enviar modelo 3D
                </ToolButton>
                <p className="text-xs text-base-content/60">GLB, glTF, STL ou OBJ. Fica só neste navegador.</p>
                <ul className="space-y-1 text-xs">
                  {spec.assets.map((a) => (
                    <li key={a.id}>{a.name} · {fmtBytes(a.bytes)}</li>
                  ))}
                </ul>
              </div>
            ),
          },
          { id: "layers", label: "Camadas", icon: <Layers />, panel: () => <LayersPanel spec={spec} commit={commit} live={live} checkpoint={checkpoint} selection={valid} setSelection={setSelection} /> },
          {
            id: "checks",
            label: "Conferir",
            icon: <ShieldCheck />,
            count: pending || undefined,
            panel: () => (
              <ChecksPanel
                checks={checks}
                onPick={(c) => setSelection(c.ids.map((id) => ({ kind: spec.startPositions.some((s) => s.id === id) ? "start" : spec.markings.some((m) => m.id === id) ? "marking" : "object", id }) as Sel))}
              />
            ),
          },
        ]}
        open={leftTab}
        onOpen={setLeftTab}
        inspector={tab === "stage" && <PropertiesPanel spec={spec} commit={commit} live={live} checkpoint={checkpoint} selection={valid} setSelection={setSelection} onDuplicate={duplicateSel} onDelete={deleteSel} />}
        context={tab === "stage" && valid.length > 0 && tool === "select" && viewMode === "2d" && (
          <FloatingBar label="Seleção">
            <span className="px-2 text-xs font-semibold">{valid.length === 1 ? (picked[0] ? spec.objects.find((o) => o.id === picked[0].id)?.name : "1 item") : `${valid.length} itens`}</span>
            <BarDivider />
            <IconButton label="Duplicar (Ctrl+D)" icon={<Copy />} onClick={duplicateSel} />
            {picked.length > 0 && (
              <IconButton
                label="Girar 90°"
                icon={<RotateCw />}
                onClick={() => {
                  const ids = new Set(picked.map((x) => x.id));
                  commit({ ...spec, objects: spec.objects.map((o) => (ids.has(o.id) && !o.locked ? { ...o, rot: (o.rot + 90) % 360 } : o)) });
                }}
              />
            )}
            <IconButton label="Excluir (Delete)" icon={<Trash2 />} variant="danger" onClick={deleteSel} />
          </FloatingBar>
        )}
        toolbar={tab === "stage" && (
          <div className="flex max-w-full flex-col items-center gap-2">
            {show2d && ["tape", "rect", "circle", "cross", "pen"].includes(tool) && (
              <FloatingBar label="Cor e largura">
                {INK.map((c) => (
                  <button key={c} type="button" className="grid size-7 place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-primary" onClick={() => setInk({ ...ink, color: c })} aria-label={`Cor ${c}`} aria-pressed={ink.color === c}>
                    <span className={cn("size-5 rounded-full border border-base-content/20", ink.color === c && "ring-2 ring-primary ring-offset-1")} style={{ background: c }} />
                  </button>
                ))}
                <ToolSelectBox className="w-24" value={ink.width} onChange={(e) => setInk({ ...ink, width: Number(e.target.value) })} aria-label="Largura">
                  {[10, 19, 25, 50, 100].map((w) => (
                    <option key={w} value={w}>
                      {w} mm
                    </option>
                  ))}
                </ToolSelectBox>
              </FloatingBar>
            )}
            {tool !== "select" && curTool && show2d && (
              <p className="pointer-events-auto rounded-md bg-base-content px-2.5 py-1 text-xs text-base-100">{curTool.hint}</p>
            )}
            {tool === "place" && template && <p className="pointer-events-auto rounded-md bg-base-content px-2.5 py-1 text-xs text-base-100">Clique no palco para colocar: {template.label}</p>}
            <FloatingBar label="Ferramentas">
              {show2d && TOOLS.map(toolButton)}
              {show2d && show3d && <BarDivider />}
              {show3d && (
                <>
                  <IconButton label="Mover no 3D" icon={<Move3d />} active={edit3d && gizmoMode === "translate"} onClick={() => { setEdit3d(!(edit3d && gizmoMode === "translate")); setGizmoMode("translate"); }} />
                  <IconButton label="Girar no 3D" icon={<RotateCw />} active={edit3d && gizmoMode === "rotate"} onClick={() => { setEdit3d(!(edit3d && gizmoMode === "rotate")); setGizmoMode("rotate"); }} />
                  <IconButton label="Mudar o tamanho no 3D" icon={<Scale3d />} active={edit3d && gizmoMode === "scale"} onClick={() => { setEdit3d(!(edit3d && gizmoMode === "scale")); setGizmoMode("scale"); }} />
                </>
              )}
              <BarDivider />
              {show2d && <IconButton label="Grade" icon={<Grid3x3 />} active={grid} aria-pressed={grid} onClick={() => setGrid(!grid)} />}
              <IconButton label="Ímã: alinha a 50 mm e aos outros itens (Alt desliga)" icon={<Magnet />} active={snap} aria-pressed={snap} onClick={() => setSnap(!snap)} />
              {!mobile && (
                <Segmented
                  label="Vista"
                  size="xs"
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: "2d", label: "2D" },
                    { value: "split", label: "2D + 3D" },
                    { value: "3d", label: "3D" },
                  ]}
                />
              )}
            </FloatingBar>
          </div>
        )}
      >
        {tab === "track" ? (
          <div className="h-full space-y-3 overflow-auto p-3">
            <InlineAlert
              action={
                <ToolButton size="xs" onClick={importArena}>
                  Importar percurso do Criador de Arenas
                </ToolButton>
              }
            >
              Monte as linhas dos robôs seguidores. Só o que estiver dentro da área azul aparece no palco.
            </InlineAlert>
          <PathEditor
            project={spec.track}
            commit={commitTrack}
            live={liveTrack}
            checkpoint={checkpoint}
            selection={trackSel}
            setSelection={setTrackSel}
            mode={trackMode}
            setMode={setTrackMode}
            brush={brush}
            setBrush={setBrush}
            svgRef={trackSvg}
            showRoom={false}
            boardLabel="Peça"
            area={{ w: spec.stage.width / 10, h: spec.stage.depth / 10, label: `palco ${spec.stage.width} × ${spec.stage.depth} mm` }}
          />
          </div>
        ) : (
          <div className={cn("grid h-full min-h-0", show2d && show3d ? "grid-cols-2" : "grid-cols-1")}>
            {show2d && (
              <div
                className="editor-dots min-h-0 overflow-hidden pb-14"
                onDragOver={(e) => e.dataTransfer.types.includes(DRAG_TYPE) && e.preventDefault()}
                onDrop={onDrop}
              >
                <PlanEditor2D
                    spec={spec}
                    specRef={specRef}
                    live={live}
                    commit={commit}
                    checkpoint={checkpoint}
                    tool={tool}
                    setTool={setTool}
                    template={template}
                    ink={ink}
                    grid={grid}
                    snap={snap}
                    selection={valid}
                    setSelection={setSelection}
                    svgRef={planSvg}
                  />
              </div>
            )}
            {show3d && (
              <div className="min-h-0 border-l border-base-300">
                  <Viewport3D
                    spec={spec}
                    actors={robots}
                    selection={valid.map((s) => s.id)}
                    gizmo={gizmo}
                    lightHelpers
                    studio
                    screen={still}
                    onPick={(id, kind, add) => {
                      if (!id || !kind) return setSelection([]);
                      const k: Sel["kind"] = kind === "light" ? "light" : kind === "participant" ? "start" : "object";
                      setSelection(add ? [...valid, { kind: k, id }] : [{ kind: k, id }]);
                    }}
                    onTransform={onTransform}
                    onSaveCamera={(pose) => commit({ ...specRef.current, cameras: [...specRef.current.cameras, { id: uid("cam-"), name: `Câmera ${specRef.current.cameras.length + 1}`, ...pose }] })}
                    hideHint
                    onEngine={(e) => (engine.current = e)}
                  />
              </div>
            )}
          </div>
        )}
      </EditorShell>

      {modal === "projects" && <ProjectsModal current={spec} onClose={() => setModal(null)} />}
      {modal === "versions" && (
        <VersionsModal
          id={spec.id}
          onClose={() => setModal(null)}
          onSaveNow={() => saveVersion("stage", spec.id, spec, `Manual · rev. ${spec.revision}`, false).then(() => addToast("Versão salva."))}
          onRestore={(v) => {
            const s = sanitizeStageSpec(v.data);
            if (!s) return;
            commit({ ...s, id: spec.id, revision: spec.revision });
            setModal(null);
            addToast("Versão restaurada (dá para desfazer).");
          }}
        />
      )}
      {modal === "model" && pendingModel && (
        <ToolDialog
          open
          size="md"
          onClose={() => { setPendingModel(null); setModal(null); }}
          title={`Importar ${pendingModel.file.name}`}
          description={`${pendingModel.format.toUpperCase()} · ${fmtBytes(pendingModel.file.size)} · ${pendingModel.tris.toLocaleString("pt-BR")} triângulos`}
          footer={
            <>
              <ToolButton onClick={() => { setPendingModel(null); setModal(null); }}>Cancelar</ToolButton>
              <ToolButton variant="primary" onClick={confirmModel}>Importar</ToolButton>
            </>
          }
        >
            {pendingModel.warnings.map((w) => (
              <InlineAlert key={w} type="warning" className="mt-2">
                {w}
              </InlineAlert>
            ))}
            <label className="mt-3 flex flex-col gap-1 text-sm">
              Unidade do arquivo
              <ToolSelectBox className="max-w-xs" value={pendingModel.scale} onChange={(e) => setPendingModel({ ...pendingModel, scale: Number(e.target.value) })}>
                <option value={1000}>metros</option>
                <option value={10}>centímetros</option>
                <option value={1}>milímetros</option>
                <option value={25.4}>polegadas</option>
              </ToolSelectBox>
            </label>
            <p className="mt-2 text-sm">
              Tamanho resultante: <b>{Math.round(pendingModel.raw.x * pendingModel.scale)} × {Math.round(pendingModel.raw.y * pendingModel.scale)} × {Math.round(pendingModel.raw.z * pendingModel.scale)} mm</b>
            </p>
            <p className="mt-1 text-xs opacity-60">O modelo é apoiado no chão e centralizado. As colisões usam uma caixa simplificada com essas medidas.</p>
        </ToolDialog>
      )}
      <ToolDialog open={!!arenaPick} onClose={() => setArenaPick(null)} title="Importar percurso" description="Escolha uma arena salva no Criador de Arenas deste navegador. A sala de resgate fica de fora.">
        {arenaPick && arenaPick.length ? (
          <div className="-mx-1 flex flex-col gap-0.5">
            {arenaPick.map((it) => (
              <ListItem key={it.id} title={it.name} onClick={() => takeArena(it.id)} />
            ))}
          </div>
        ) : (
          <ToolEmpty title="Nenhuma arena" />
        )}
      </ToolDialog>
    </>
  );
}

function ProjectsModal({ current, onClose }: { current: StageSpec; onClose: () => void }) {
  const { confirm, dialog } = useToolConfirm();
  const [list, setList] = useState<StageSpec[] | null>(null);
  useEffect(() => {
    listStages().then(setList);
  }, []);
  const open = (id: string) => hardNavigate(`?stage=${encodeURIComponent(id)}`);
  return (
    <>
      <ToolDialog
        open
        size="lg"
        onClose={onClose}
        title="Palcos neste navegador"
        description="Tudo fica salvo localmente (sem conta). Exporte o .palco.json para compartilhar com a equipe."
        footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}
      >
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {STAGE_PRESETS.map((p) => (
            <button
              key={p.id}
              className="rounded-box border border-base-300 p-3 text-left text-sm hover:border-primary"
              onClick={async () => {
                const s = p.build();
                await saveStage(s);
                open(s.id);
              }}
            >
              <div className="font-semibold">+ {p.label}</div>
              <div className="text-xs opacity-60">{p.description}</div>
            </button>
          ))}
        </div>
        <ul className="mt-4 max-h-80 divide-y divide-base-300 overflow-auto">
          {list === null && <li className="py-3 text-center"><ToolSpinner /></li>}
          {list?.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1">
                <div className="font-semibold">
                  {s.name} {s.id === current.id && <ToolBadge tone="primary" className="h-4 px-1 text-[10px]">aberto</ToolBadge>}
                </div>
                <div className="text-xs opacity-60">
                  {s.stage.width} × {s.stage.depth} mm · {s.objects.length} objetos · rev. {s.revision} · {new Date(s.updatedAt).toLocaleString("pt-BR")}
                </div>
              </div>
              <ToolButton size="xs" onClick={() => open(s.id)}>
                Abrir
              </ToolButton>
              <ToolButton
                size="xs"
                onClick={async () => {
                  const c = { ...structuredClone(s), id: uid("stage-"), name: `${s.name} (cópia)`, revision: 1 };
                  await saveStage(c);
                  setList(await listStages());
                }}
              >
                Duplicar
              </ToolButton>
              <ToolButton
                variant="ghost" size="xs" className="text-error"
                disabled={s.id === current.id}
                onClick={async () => {
                  if (!(await confirm({ title: `Excluir “${s.name}”?`, message: "O palco some deste navegador. Apresentações que já usam este palco guardam uma cópia dele.", confirmLabel: "Excluir", intent: "danger" }))) return;
                  await deleteStage(s.id);
                  setList(await listStages());
                }}
              >
                Excluir
              </ToolButton>
            </li>
          ))}
        </ul>
      </ToolDialog>
      {dialog}
    </>
  );
}
