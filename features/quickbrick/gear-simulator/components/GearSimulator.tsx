"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  Box,
  Circle,
  Download,
  FilePlus2,
  FolderOpen,
  GraduationCap,
  Grid3x3,
  Keyboard,
  Maximize,
  Redo2,
  Save,
  Undo2,
  Upload,
} from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolScope, ToolSelect, ToolTabs, Toolbar, ToolbarDivider, ToolbarGroup, ToolbarSpacer, useToolConfirm } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import { useToast } from "@/components/stage";
import { ShortcutsDialog, type ShortcutGroup } from "@/features/quickbrick/shared/components/LocalLibrary";
import { connectGears, moveGear, newId, removeGear, validateProject } from "@/features/quickbrick/gear-simulator/lib/graph";
import { fmt, gearDimensions } from "@/features/quickbrick/gear-simulator/lib/math";
import { createGear, createProject, duplicateGear, freeSpot, nextGearName, parseProject, serializeProject } from "@/features/quickbrick/gear-simulator/lib/project";
import { slug } from "@/features/quickbrick/gear-simulator/lib/stl";
import { toothStep } from "@/features/quickbrick/gear-simulator/lib/simulation";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";
import { AssistantDialog } from "./AssistantDialog";
import { ComponentsPanel } from "./ComponentsPanel";
import { ExportDialog } from "./ExportDialog";
import { LearnDialog } from "./LearnDialog";
import type { LearnTopicId } from "../lib/learn";
import { ProjectsDialog } from "./ProjectsDialog";
import { PropertiesPanel } from "./PropertiesPanel";
import { SimulationBar } from "./SimulationBar";
import { useGearProject } from "../hooks/useGearProject";
import { DEFAULT_VIEW, createSimClock, type ToolMode, type ViewPreset, type ViewSettings } from "../lib/view";

const Viewport = dynamic(() => import("./Viewport"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-[13px] text-base-content/55">
      <span className="flex items-center gap-2">
        <span className="loading loading-spinner loading-sm" /> Carregando o visualizador 3D…
      </span>
    </div>
  ),
});


const SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Simulação e vista",
    items: [
      { keys: ["Espaço"], label: "Iniciar / pausar a simulação" },
      { keys: ["F"], label: "Enquadrar tudo" },
      { keys: ["1", "2", "3", "0"], label: "Vista superior · frontal · lateral · 3D" },
      { keys: ["W"], label: "Sólido / arame" },
    ],
  },
  {
    title: "Edição",
    items: [
      { keys: ["N"], label: "Nova engrenagem" },
      { keys: ["V", "E", "A", "M"], label: "Selecionar · Engrenar · Mesmo eixo · Medir" },
      { keys: ["←", "→", "↑", "↓"], label: "Mover 1 mm (Shift: 10 mm)" },
      { keys: ["Shift", "arrastar"], label: "Mover o conjunto inteiro" },
      { keys: ["Ctrl", "D"], label: "Duplicar" },
      { keys: ["Delete"], label: "Excluir" },
      { keys: ["Ctrl", "Z"], label: "Desfazer" },
      { keys: ["Ctrl", "Shift", "Z"], label: "Refazer" },
      { keys: ["Esc"], label: "Cancelar ferramenta / limpar seleção" },
    ],
  },
];

function useDarkTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(document.documentElement.getAttribute("data-theme") === "darkScheme");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

/** Painéis laterais (lg+) ou em abas abaixo do visualizador: renderiza só um dos dois. */
function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

export default function GearSimulator() {
  const { project, update, undo, redo, replace, canUndo, canRedo, saveState } = useGearProject();
  if (!project)
    return (
      <div className="grid h-[60vh] place-items-center text-[13px] text-base-content/55">
        <span className="flex items-center gap-2">
          <span className="loading loading-spinner loading-sm" /> Abrindo o projeto salvo…
        </span>
      </div>
    );
  return <Workspace {...{ project, update, undo, redo, replace, canUndo, canRedo, saveState }} />;
}

function Workspace({
  project,
  update,
  undo,
  redo,
  replace,
  canUndo,
  canRedo,
  saveState,
}: Omit<ReturnType<typeof useGearProject>, "project"> & { project: GearProject }) {
  const dark = useDarkTheme();
  const desktop = useIsDesktop();
  const [selectedId, setSelectedId] = useState<string | null>(project.gears[0]?.id ?? null);
  const [tool, setTool] = useState<ToolMode>("select");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [measureRaw, setMeasure] = useState<[string, string] | null>(null);
  const [view, setView] = useState<ViewSettings>(DEFAULT_VIEW);
  const [preset, setPreset] = useState<{ view: ViewPreset; n: number }>({ view: "iso", n: 0 });
  const [fitSignal, setFitSignal] = useState(0);
  const [playingRaw, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [frameSignal, setFrameSignal] = useState(0);
  const [sim] = useState(createSimClock);
  const [dialog, setDialog] = useState<null | "assistant" | "export" | "projects" | "examples" | "shortcuts">(null);
  const [learn, setLearn] = useState<LearnTopicId | null>(null);
  const [mobileTab, setMobileTab] = useState<"components" | "properties">("properties");
  const [status, setStatus] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  const validation = useMemo(() => validateProject(project), [project]);
  const selected = project.gears.find((g) => g.id === selectedId) ?? null;

  const { addToast } = useToast();
  const notify = useCallback((msg: string, type: "success" | "error" | "info" = "info") => void addToast(msg, type), [addToast]);

  // Estados derivados: a simulação para sozinha se o trem ficar inválido, e
  // a medição some se uma das peças for removida (ex.: por desfazer).
  const playing = playingRaw && validation.canSimulate;
  const measure = measureRaw && measureRaw.every((id) => project.gears.some((g) => g.id === id)) ? measureRaw : null;
  const topology = `${project.driverId}|${project.connections.map((c) => c.id).join(",")}`;

  const openProject = useCallback(
    (p: GearProject, message: string) => {
      replace(p);
      setSelectedId(p.gears[0]?.id ?? null);
      setPlaying(false);
      setMeasure(null);
      setPendingId(null);
      setTool("select");
      sim.reset();
      setPreset((s) => ({ view: "iso", n: s.n + 1 }));
      notify(message, "success");
    },
    [replace, notify, sim],
  );

  const addGear = useCallback(() => {
    const g = createGear({ name: nextGearName(project) }, project.gears.length);
    const spot = freeSpot(project, gearDimensions(g).outsideDiameter / 2);
    const ng = { ...g, ...spot };
    update((p) => ({ ...p, gears: [...p.gears, ng], driverId: p.driverId ?? (p.gears.length === 0 ? ng.id : null) }));
    setSelectedId(ng.id);
    setFitSignal((n) => n + 1);
  }, [project, update]);

  const deleteSelected = useCallback(async () => {
    if (!selected) return;
    const nConn = project.connections.filter((c) => c.a === selected.id || c.b === selected.id).length;
    if (nConn > 0 && !(await confirm({ title: `Excluir ${selected.name}?`, message: `As ${nConn} conexão(ões) dela também serão removidas. Você pode desfazer com Ctrl+Z.`, confirmLabel: "Excluir" }))) return;
    update((p) => removeGear(p, selected.id));
    setSelectedId(null);
  }, [selected, project.connections, confirm, update]);

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const r = duplicateGear(project, selected.id);
    update(() => r.project);
    if (r.newId) setSelectedId(r.newId);
  }, [selected, project, update]);

  const onPick = useCallback(
    (id: string) => {
      if (tool === "measure") {
        if (!pendingId || pendingId === id) {
          setPendingId(id);
          setMeasure(null);
        } else {
          setMeasure([pendingId, id]);
          setPendingId(null);
        }
        return;
      }
      if (tool === "mesh" || tool === "shaft") {
        if (!pendingId) return setPendingId(id);
        if (pendingId === id) return setPendingId(null);
        const r = connectGears(project, pendingId, id, tool);
        setPendingId(null);
        if (r.error) return notify(r.error, "error");
        update(() => r.project);
        setSelectedId(id);
        notify(r.message, "success");
      }
    },
    [tool, pendingId, project, update, notify],
  );

  const dragKey = useRef(0);
  const onDrag = useCallback(
    (id: string, x: number, y: number, whole: boolean) => {
      const mode = moveGear(project, id, x, y, { grid: view.grid, whole }).mode;
      setStatus(mode === "orbit" ? "Girando em volta da parceira (mantém o engrenamento)" : mode === "assembly" ? "Movendo o conjunto inteiro" : "Movendo");
      update((p) => moveGear(p, id, x, y, { grid: view.grid, whole }).project, `drag:${dragKey.current}`);
    },
    [project, update, view.grid],
  );
  const onDragEnd = useCallback(() => {
    dragKey.current++;
    setStatus("");
  }, []);

  const exportJson = () => {
    const blob = new Blob([serializeProject(project)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(project.name)}.engrenagens.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify("Projeto exportado em JSON.", "success");
  };

  const importJson = async (file: File) => {
    const r = parseProject(await file.text());
    if (!r.project) return notify(`Não foi possível importar: ${r.errors.slice(0, 3).join(" ")}`, "error");
    const now = new Date().toISOString();
    openProject({ ...r.project, id: newId("p"), updatedAt: now }, `"${r.project.name}" importado como um novo projeto.`);
  };

  const togglePlay = useCallback(() => {
    if (!validation.canSimulate) return;
    setPlaying((v) => !v);
  }, [validation.canSimulate]);
  const resetSim = () => {
    sim.reset();
    setPlaying(false);
    setFrameSignal((n) => n + 1);
  };
  const stepSim = () => {
    const d = project.gears.find((g) => g.id === project.driverId);
    if (!d) return;
    sim.advance(toothStep(d.teeth, direction));
    setFrameSignal((n) => n + 1);
  };

  // Atalhos de teclado.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (mod) return;
      else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selected) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === "Escape") {
        if (tool !== "select" || pendingId) {
          setTool("select");
          setPendingId(null);
        } else {
          setSelectedId(null);
          setMeasure(null);
        }
      } else if (k === "n") addGear();
      else if (k === "v") (setTool("select"), setPendingId(null));
      else if (k === "e") (setTool("mesh"), setPendingId(null));
      else if (k === "a") (setTool("shaft"), setPendingId(null));
      else if (k === "m") (setTool("measure"), setPendingId(null));
      else if (k === "f") setFitSignal((n) => n + 1);
      else if (k === "w") setView((v) => ({ ...v, wireframe: !v.wireframe }));
      else if (k === "1") setPreset((s) => ({ view: "top", n: s.n + 1 }));
      else if (k === "2") setPreset((s) => ({ view: "front", n: s.n + 1 }));
      else if (k === "3") setPreset((s) => ({ view: "side", n: s.n + 1 }));
      else if (k === "0") setPreset((s) => ({ view: "iso", n: s.n + 1 }));
      else if (e.key === "?") setDialog("shortcuts");
      else if (e.key.startsWith("Arrow") && selected) {
        e.preventDefault();
        const s = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0;
        const dy = e.key === "ArrowDown" ? -s : e.key === "ArrowUp" ? s : 0;
        update((p) => moveGear(p, selected.id, selected.x + dx, selected.y + dy, { grid: 0 }).project, `nudge:${selected.id}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, duplicateSelected, togglePlay, deleteSelected, selected, tool, pendingId, addGear, update]);

  const changeTool = (t: ToolMode) => {
    setTool(t);
    setPendingId(null);
    if (t !== "measure") setMeasure(null);
  };

  const saveLabel = saveState === "saving" ? "Salvando…" : saveState === "saved" ? "Salvo neste navegador" : saveState === "error" ? "Erro ao salvar" : "";

  const components = (
    <ComponentsPanel
      project={project}
      validation={validation}
      selectedId={selectedId}
      tool={tool}
      onTool={changeTool}
      onSelect={(id) => {
        if (tool !== "select") onPick(id);
        else setSelectedId(id);
        setMobileTab("properties");
      }}
      onAdd={addGear}
      onAssistant={() => setDialog("assistant")}
    />
  );
  const properties = (
    <PropertiesPanel
      project={project}
      gear={selected}
      validation={validation}
      update={update}
      onHelp={setLearn}
      onDuplicate={duplicateSelected}
      onDelete={deleteSelected}
      onFocus={() => setFitSignal((n) => n + 1)}
      notify={notify}
    />
  );

  return (
    <ToolScope className="relative overflow-hidden rounded-xl border border-base-300 bg-base-100">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:h-[calc(100dvh-7rem)] lg:min-h-[640px] lg:grid-cols-[16rem_minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)_auto]">
        {/* Barra superior */}
        <Toolbar label="Projeto" className="lg:col-span-3">
          <ToolbarGroup className="min-w-0">
            <label className="sr-only" htmlFor="gear-project-name">
              Nome do projeto
            </label>
            <input
              id="gear-project-name"
              value={project.name}
              maxLength={80}
              onChange={(e) => update((p) => ({ ...p, name: e.target.value }), "project-name")}
              className="h-8 w-44 min-w-0 rounded-md border border-transparent bg-transparent px-2 text-[14px] font-bold hover:border-base-300 focus:border-primary focus:outline-none sm:w-60"
            />
            <span className="hidden items-center gap-1 text-[11px] text-base-content/50 md:flex" aria-live="polite">
              <Save size={12} /> {saveLabel}
            </span>
          </ToolbarGroup>
          <ToolbarDivider />
          <ToolbarGroup>
            <IconButton label="Novo projeto" icon={<FilePlus2 />} onClick={() => openProject(createProject(), "Novo projeto criado. O anterior continua salvo em Projetos.")} />
            <ToolButton size="sm" variant="ghost" icon={<FolderOpen />} onClick={() => setDialog("projects")}>
              <span className="hidden sm:inline">Projetos</span>
            </ToolButton>
            <ToolButton size="sm" variant="ghost" icon={<BookOpen />} onClick={() => setDialog("examples")}>
              <span className="hidden sm:inline">Exemplos</span>
            </ToolButton>
          </ToolbarGroup>
          <ToolbarDivider />
          <ToolbarGroup>
            <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
            <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
          </ToolbarGroup>
          <ToolbarDivider />
          <ToolbarGroup>
            <IconButton label="Importar projeto (JSON)" icon={<Upload />} onClick={() => fileRef.current?.click()} />
            <IconButton label="Exportar projeto (JSON)" icon={<Download />} onClick={exportJson} />
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
          </ToolbarGroup>
          <ToolbarSpacer />
          <ToolbarGroup>
            <IconButton label="Aprender" icon={<GraduationCap />} onClick={() => setLearn("gear")} />
            <IconButton label="Atalhos (?)" icon={<Keyboard />} onClick={() => setDialog("shortcuts")} />
            <ToolButton variant="primary" size="sm" icon={<Box />} onClick={() => setDialog("export")} disabled={!project.gears.length}>
              Exportar STL
            </ToolButton>
          </ToolbarGroup>
        </Toolbar>

        {/* Painel esquerdo */}
        {desktop && (
          <aside aria-label="Componentes e ferramentas" className="min-h-0 border-r border-base-300 bg-base-100">
            {components}
          </aside>
        )}

        {/* Área central */}
        <section aria-label="Visualizador 3D" className="relative h-[55vh] min-h-[360px] bg-base-200/60 lg:h-auto lg:min-h-0">
          <div className="absolute inset-x-2 top-2 z-10 flex flex-wrap items-center gap-1">
            <div className="flex items-center gap-1 rounded-lg border border-base-300 bg-base-100/90 p-1 shadow-sm backdrop-blur">
              <Segmented
                size="xs"
                label="Projeção"
                value={view.camera}
                onChange={(v) => setView((s) => ({ ...s, camera: v }))}
                options={[
                  { value: "perspective", label: "Persp." },
                  { value: "orthographic", label: "Orto." },
                ]}
              />
              <Segmented
                size="xs"
                label="Vista"
                value={preset.view}
                onChange={(v) => setPreset((s) => ({ view: v, n: s.n + 1 }))}
                options={[
                  { value: "iso", label: "3D", title: "Isométrica (0)" },
                  { value: "top", label: "Sup.", title: "Superior (1)" },
                  { value: "front", label: "Front.", title: "Frontal (2)" },
                  { value: "side", label: "Lat.", title: "Lateral (3)" },
                ]}
              />
              <IconButton size="xs" label="Enquadrar tudo (F)" icon={<Maximize />} onClick={() => setFitSignal((n) => n + 1)} />
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-base-300 bg-base-100/90 p-1 shadow-sm backdrop-blur">
              <IconButton size="xs" label="Círculos primitivo, externo, de raiz e de base" icon={<Circle />} active={view.showCircles} onClick={() => setView((s) => ({ ...s, showCircles: !s.showCircles }))} />
              <IconButton size="xs" label="Grade" icon={<Grid3x3 />} active={view.showGrid} onClick={() => setView((s) => ({ ...s, showGrid: !s.showGrid }))} />
              <Segmented
                size="xs"
                label="Modo de exibição"
                value={view.wireframe ? "wire" : "solid"}
                onChange={(v) => setView((s) => ({ ...s, wireframe: v === "wire" }))}
                options={[
                  { value: "solid", label: "Sólido" },
                  { value: "wire", label: "Arame" },
                ]}
              />
              <label className="flex items-center gap-1 pl-1 text-[11px] text-base-content/60">
                Snap
                <ToolSelect value={view.grid} onChange={(e) => setView((s) => ({ ...s, grid: Number(e.target.value) }))} aria-label="Passo do snap" className="!h-6 w-[4.6rem] !text-[11px]">
                  <option value={0}>livre</option>
                  <option value={0.5}>0,5 mm</option>
                  <option value={1}>1 mm</option>
                  <option value={5}>5 mm</option>
                  <option value={10}>10 mm</option>
                </ToolSelect>
              </label>
            </div>
          </div>

          {project.gears.length === 0 ? (
            <div className="grid h-full place-items-center p-6">
              <div className="max-w-sm space-y-3 text-center">
                <p className="text-[15px] font-bold">Comece seu sistema de transmissão</p>
                <p className="text-[13px] text-base-content/60">Crie uma engrenagem, deixe o assistente encontrar dentes compatíveis ou abra um exemplo pronto.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <ToolButton variant="primary" onClick={addGear}>
                    Nova engrenagem
                  </ToolButton>
                  <ToolButton onClick={() => setDialog("assistant")}>Assistente</ToolButton>
                  <ToolButton onClick={() => setDialog("examples")}>Exemplos</ToolButton>
                </div>
              </div>
            </div>
          ) : (
            <Viewport
              project={project}
              validation={validation}
              selectedId={selectedId}
              pendingId={pendingId}
              tool={tool}
              view={view}
              measure={measure}
              sim={sim}
              topology={topology}
              playing={playing}
              playbackRate={rate}
              direction={direction}
              simulating={validation.canSimulate}
              frameSignal={frameSignal}
              fitSignal={fitSignal}
              preset={preset}
              dark={dark}
              onSelect={setSelectedId}
              onPick={onPick}
              onDrag={onDrag}
              onDragEnd={onDragEnd}
            />
          )}
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-col items-start gap-1">
            {project.gears
              .filter((g) => validation.invalidGears.has(g.id))
              .map((g) => (
                <span key={g.id} className="rounded-md bg-error px-2 py-1 text-[11px] font-semibold text-error-content shadow-sm">
                  {g.name}: geometria inválida — veja o painel de propriedades
                </span>
              ))}
            {(status || measure || selected) && (
              <span className="rounded-md bg-base-100/90 px-2 py-1 text-[11px] text-base-content/75 shadow-sm" aria-live="polite">
                {status ||
                  (measure
                    ? (() => {
                        const [a, b] = measure.map((id) => project.gears.find((g) => g.id === id)!);
                        return `Distância entre eixos ${a.name} ↔ ${b.name}: ${fmt(Math.hypot(b.x - a.x, b.y - a.y), 3)} mm (no plano XY)`;
                      })()
                    : selected && `Selecionada: ${selected.name} · ${selected.teeth} dentes · Ø ${fmt(validation.dims.get(selected.id)?.outsideDiameter ?? NaN, 2)} mm · (${fmt(selected.x, 2)}; ${fmt(selected.y, 2)}) mm`)}
              </span>
            )}
          </div>
        </section>

        {/* Painel direito */}
        {desktop && (
          <aside aria-label="Propriedades" className="min-h-0 overflow-y-auto border-l border-base-300 bg-base-100">
            {properties}
          </aside>
        )}

        {/* Barra inferior */}
        <div className="lg:col-span-3">
          <SimulationBar
            project={project}
            validation={validation}
            selectedId={selectedId}
            playing={playing}
            rate={rate}
            direction={direction}
            onPlay={togglePlay}
            onReset={resetSim}
            onStep={stepSim}
            onRate={setRate}
            onReverse={() => setDirection((d) => (d === 1 ? -1 : 1))}
            onRpm={(rpm) => update((p) => ({ ...p, gears: p.gears.map((g) => (g.id === p.driverId ? { ...g, inputRpm: rpm } : g)) }), "rpm")}
            onHelp={setLearn}
          />
        </div>

        {/* Celular/tablet: painéis em abas abaixo */}
        {!desktop && (
        <div className="border-t border-base-300 bg-base-100">
          <ToolTabs
            className="px-3"
            value={mobileTab}
            onChange={setMobileTab}
            tabs={[
              { value: "properties", label: "Propriedades" },
              { value: "components", label: "Componentes", count: project.gears.length },
            ]}
          />
          <div className={cn(mobileTab === "components" ? "h-[60vh]" : "")}>{mobileTab === "components" ? components : properties}</div>
        </div>
        )}
      </div>

      <AssistantDialog
        open={dialog === "assistant"}
        onClose={() => setDialog(null)}
        project={project}
        onApply={(p, ids, message) => {
          update(() => p);
          setSelectedId(ids[0] ?? null);
          setDialog(null);
          setFitSignal((n) => n + 1);
          notify(message, "success");
        }}
      />
      <ExportDialog open={dialog === "export"} onClose={() => setDialog(null)} project={project} validation={validation} selectedId={selectedId} update={update} notify={notify} />
      {(dialog === "projects" || dialog === "examples") && (
      <ProjectsDialog
        key={dialog}
        open
        initialTab={dialog === "examples" ? "examples" : "projects"}
        onClose={() => setDialog(null)}
        current={project}
        onOpen={openProject}
        confirm={confirm}
      />
      )}
      <LearnDialog topic={learn} onTopic={setLearn} onClose={() => setLearn(null)} />
      <ShortcutsDialog open={dialog === "shortcuts"} onClose={() => setDialog(null)} groups={SHORTCUTS} />
      {confirmDialog}
    </ToolScope>
  );
}
