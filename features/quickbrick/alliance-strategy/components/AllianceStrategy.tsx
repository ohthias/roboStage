"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bot,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  FolderOpen,
  Grid3x3,
  ImageDown,
  Keyboard,
  LayoutTemplate,
  Maximize2,
  MousePointer2,
  PenLine,
  Pencil,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Repeat,
  Route,
  Copy,
  Settings2,
  Spline,
  SquareDashed,
  StickyNote,
  Target,
  Trash2,
  Trophy,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  IconButton,
  Panel,
  Segmented,
  ToolButton,
  ToolMenu,
  ToolScope,
  cn,
  useToast,
  useToolConfirm,
} from "@/components/stage";
import { useUndoShortcuts, useUndoable } from "@/lib/hooks/useUndoable";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { downloadFile, slug } from "@/features/leagues/ftc/lib/storage";
import { parseTeleopPrefill } from "@/features/quickscout/lib/teleop-link";
import {
  LibraryDialog,
  ShortcutsDialog,
  StatusBar,
  StatusItem,
  useLibraryAutosave,
  useLocalLibrary,
  useShortcutKey,
  type LocalLibrary,
  type ShortcutGroup,
} from "@/features/quickbrick/shared/components/LocalLibrary";
import { downloadBlob, readTextFile, svgToPngBlob } from "@/features/quickbrick/shared/lib/svgExport";
import type { AlliancePlan, Alliance, Selection, ToolKey } from "../types";
import {
  PHASE_KEYS,
  activeScenario,
  addOpponent,
  carryPosesForward,
  clampVec,
  copyPhaseInto,
  duplicateScenario,
  newPlan,
  newScenario,
  normAngle,
  phaseInfo,
  poseOf,
  removeRobot,
  switchAlliance,
  updatePhase,
} from "../lib/model";
import { findConflicts, findCrossings, phaseDuration } from "../lib/playback";
import { estimate } from "../lib/score";
import { LIBRARY_NS, MAX_IMPORT_BYTES, exportFile, importFile, readLegacyLocal, sanitizePlan } from "../lib/storage";
import { applyTemplateToScenario, buildTemplateScenario, planFromTemplate, type TemplateKey } from "../lib/templates";
import { usePlayback } from "../hooks/usePlayback";
import Arena, { type ArenaHandle } from "./Arena";
import Briefing from "./Briefing";
import { ScenarioNameDialog, TemplatesDialog, type TemplateTarget } from "./Dialogs";
import PrintSheet from "./PrintSheet";
import PropertiesPanel from "./PropertiesPanel";
import ScorePanel, { RpBadges } from "./ScorePanel";
import Timeline from "./Timeline";
import { BottomSheet } from "./ui";

/* ------------------------------------------------------------------ */

const TOOLS: { key: ToolKey; label: string; hint: string; icon: ReactNode; shortcut: string }[] = [
  { key: "select", label: "Selecionar", hint: "Selecione e arraste elementos. Arraste o fundo para mover a visão.", icon: <MousePointer2 />, shortcut: "V" },
  { key: "robot", label: "Robô", hint: "Toque na arena para levar o robô selecionado até lá.", icon: <Bot />, shortcut: "R" },
  { key: "path", label: "Trajetória", hint: "Arraste a partir de um robô para desenhar o caminho dele nesta fase.", icon: <Spline />, shortcut: "P" },
  { key: "objective", label: "Objetivo", hint: "Toque para marcar uma ação ou destino prioritário.", icon: <Target />, shortcut: "O" },
  { key: "cycle", label: "Ciclo", hint: "Arraste de um ponto a outro para indicar um movimento repetido.", icon: <Repeat />, shortcut: "C" },
  { key: "region", label: "Região", hint: "Arraste para delimitar a área de atuação de um robô.", icon: <SquareDashed />, shortcut: "G" },
  { key: "draw", label: "Desenho", hint: "Marcação livre com o dedo ou o mouse.", icon: <PenLine />, shortcut: "D" },
  { key: "note", label: "Anotação", hint: "Toque para deixar uma instrução escrita na arena.", icon: <StickyNote />, shortcut: "N" },
  { key: "erase", label: "Apagar", hint: "Toque num elemento para apagá-lo.", icon: <Eraser />, shortcut: "E" },
];

const SHORTCUTS: ShortcutGroup[] = [
  { title: "Ferramentas", items: TOOLS.map((t) => ({ keys: [t.shortcut], label: t.label })) },
  {
    title: "Edição",
    items: [
      { keys: ["Ctrl", "Z"], label: "Desfazer" },
      { keys: ["Ctrl", "Shift", "Z"], label: "Refazer" },
      { keys: ["←", "↑", "→", "↓"], label: "Mover seleção (Shift: mais rápido)" },
      { keys: ["[", "]"], label: "Girar robô 15°" },
      { keys: ["Del"], label: "Apagar seleção" },
      { keys: ["Esc"], label: "Limpar seleção" },
    ],
  },
  {
    title: "Arena e reprodução",
    items: [
      { keys: ["Espaço"], label: "Reproduzir / pausar" },
      { keys: ["1–5"], label: "Ir para a fase" },
      { keys: ["Ctrl", "roda"], label: "Zoom" },
      { keys: ["B"], label: "Briefing em tela cheia" },
    ],
  },
];

const withName = (p: AlliancePlan, name: string): AlliancePlan => ({ ...p, name });
const fallbackPlan = () => readLegacyLocal() ?? planFromTemplate(newPlan("red"), "balanced");

/* ------------------------------------------------------------------ */

export default function AllianceStrategy() {
  const { addToast } = useToast();
  const [state, setState] = useState<{ doc: AlliancePlan | null; rev: number }>({ doc: null, rev: 0 });
  const library = useLocalLibrary<AlliancePlan>(
    { ns: LIBRARY_NS, sanitize: sanitizePlan, fallback: fallbackPlan, nameOf: (p) => p.name, withName },
    (doc) => setState((s) => ({ doc, rev: s.rev + 1 })),
  );

  // Ponte com o QuickScout (?from=quickscout&match=…&teams=…): cria um plano novo uma vez.
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const prefillDone = useRef(false);
  useEffect(() => {
    if (prefillDone.current) return;
    prefillDone.current = true;
    const pre = parseTeleopPrefill(new URLSearchParams(params.toString()));
    if (!pre) return;
    const teams: [string, string] = [pre.teams?.[0] ? String(pre.teams[0]) : "", pre.teams?.[1] ? String(pre.teams[1]) : ""];
    const base = planFromTemplate(newPlan(pre.alliance ?? "red", teams), "balanced");
    const plan: AlliancePlan = {
      ...base,
      name: pre.match ? `Partida ${pre.match}` : "Plano do QuickScout",
      match: pre.match?.slice(0, 10) ?? "",
      opponent: pre.opponentProjection ?? null,
      source: { event: pre.event, season: pre.season, opponents: pre.opponents },
    };
    library.create(plan);
    addToast(`Plano criado a partir do QuickScout${pre.match ? ` para a partida ${pre.match}` : ""}.`, "success");
    router.replace(pathname, { scroll: false });
  }, [params, library, addToast, router, pathname]);

  const doc = state.doc ?? library.initial;
  return <Editor key={`${library.id}:${state.rev}`} initial={doc} library={library} />;
}

/* ------------------------------------------------------------------ */

function Editor({ initial, library }: { initial: AlliancePlan; library: LocalLibrary<AlliancePlan> }) {
  const { addToast } = useToast();
  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const history = useUndoable<AlliancePlan>(initial);
  const { value: plan, commit, live, checkpoint, undo, redo, canUndo, canRedo } = history;
  useLibraryAutosave(library, plan);
  useUndoShortcuts(undo, redo);

  const [phase, setPhase] = useState<StrategyPhaseKey>("auto");
  const [tool, setTool] = useState<ToolKey>("select");
  const [selection, setSelection] = useState<Selection>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showNotes, setShowNotes] = useState(true);
  const [showPaths, setShowPaths] = useState(true);
  const [playAll, setPlayAll] = useState(false);
  const [briefing, setBriefing] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [sheet, setSheet] = useState<"props" | "score" | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [scenarioDialog, setScenarioDialog] = useState<null | "rename" | "duplicate" | "new">(null);
  const arenaRef = useRef<ArenaHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const scenario = activeScenario(plan);
  const est = useMemo(() => estimate(plan, scenario), [plan, scenario]);
  const conflicts = useMemo(() => findConflicts(scenario, phase, plan.alliance), [scenario, phase, plan.alliance]);
  const crossings = useMemo(() => findCrossings(scenario.phases[phase].paths), [scenario, phase]);
  const duration = phaseDuration(scenario, phase);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const playRef = useRef<() => void>(() => {});
  const pb = usePlayback(duration, () => {
    if (!playAll) return;
    const idx = PHASE_KEYS.indexOf(phaseRef.current);
    const next = PHASE_KEYS[idx + 1];
    if (!next) return;
    setPhase(next);
    requestAnimationFrame(() => playRef.current());
  });
  useEffect(() => {
    playRef.current = pb.play;
  }, [pb.play]);

  const changePhase = useCallback(
    (k: StrategyPhaseKey) => {
      setPhase(k);
      pb.restart();
      setSelection((s) => (s?.kind === "robot" ? s : null));
    },
    [pb],
  );

  const onArenaChange = useCallback((p: AlliancePlan, mode: "live" | "commit") => (mode === "live" ? live(p) : commit(p)), [live, commit]);

  /* ----------------------------------------------- impressão */
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  /* ----------------------------------------------- teclado */
  useShortcutKey(useCallback(() => setShortcutsOpen(true), []));
  const planRef = useRef(plan);
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (briefing || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      const t = TOOLS.find((x) => x.shortcut.toLowerCase() === k.toLowerCase());
      if (t) {
        setTool(t.key);
        return;
      }
      if (/^[1-5]$/.test(k)) {
        changePhase(PHASE_KEYS[Number(k) - 1]);
        return;
      }
      if (k === "b" || k === "B") {
        setBriefing(true);
        return;
      }
      if (k === " " && (el === document.body || el.tagName === "svg" || el.closest("svg"))) {
        e.preventDefault();
        if (pb.playing) pb.pause();
        else pb.play();
        return;
      }
      if (k === "Escape") {
        setSelection(null);
        return;
      }
      const sel = selection;
      if (!sel) return;
      const p = planRef.current;
      const s = activeScenario(p);
      if (k === "Delete" || k === "Backspace") {
        if (sel.kind === "robot") return;
        e.preventDefault();
        const key = ({ path: "paths", objective: "objectives", cycle: "cycles", region: "regions", drawing: "drawings", note: "notes" } as const)[sel.kind];
        commit(updatePhase(p, phase, (x) => ({ ...x, [key]: (x[key] as { id: string }[]).filter((it) => it.id !== sel.id) })));
        setSelection(null);
        return;
      }
      const step = e.shiftKey ? 0.025 : 0.005;
      const delta = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } }[k as "ArrowLeft"];
      if (delta) {
        e.preventDefault();
        // setas seguem a tela: com a aliança azul a arena está girada 180°
        const d = p.alliance === "blue" ? { x: -delta.x, y: -delta.y } : delta;
        if (sel.kind === "robot") {
          const pose = poseOf(s, phase, sel.id, p.alliance);
          commit(updatePhase(p, phase, (x) => ({ ...x, poses: { ...x.poses, [sel.id]: { ...pose, ...clampVec({ x: pose.x + d.x, y: pose.y + d.y }) } } })));
        } else if (sel.kind === "objective") {
          commit(updatePhase(p, phase, (x) => ({ ...x, objectives: x.objectives.map((o) => (o.id === sel.id ? { ...o, pos: clampVec({ x: o.pos.x + d.x, y: o.pos.y + d.y }) } : o)) })));
        } else if (sel.kind === "note") {
          commit(updatePhase(p, phase, (x) => ({ ...x, notes: x.notes.map((o) => (o.id === sel.id ? { ...o, pos: clampVec({ x: o.pos.x + d.x, y: o.pos.y + d.y }) } : o)) })));
        }
        return;
      }
      if ((k === "[" || k === "]") && sel.kind === "robot") {
        const pose = poseOf(s, phase, sel.id, p.alliance);
        const dt = (k === "]" ? 15 : -15) * (e.shiftKey ? 3 : 1);
        commit(updatePhase(p, phase, (x) => ({ ...x, poses: { ...x.poses, [sel.id]: { ...pose, theta: normAngle(pose.theta + dt) } } })));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [briefing, changePhase, commit, pb, phase, selection]);

  /* ----------------------------------------------- arquivo */
  const exportJson = () => {
    downloadFile(`estrategia-${slug(plan.name)}.json`, exportFile(plan));
    addToast("Arquivo .json salvo.", "success");
  };
  const exportPng = async () => {
    const svg = arenaRef.current?.svg;
    if (!svg) return;
    try {
      const blob = await svgToPngBlob(svg, { viewBox: "-150 -150 1300 1300", maxPx: 2000 });
      downloadBlob(`arena-${slug(plan.name)}-${phase}.png`, blob);
      addToast("Imagem da arena exportada.", "success");
    } catch {
      addToast("Não foi possível gerar a imagem neste navegador.", "error");
    }
  };
  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await readTextFile(file, MAX_IMPORT_BYTES);
      const res = importFile(text);
      if (!res.ok) {
        addToast(res.error, "error");
        return;
      }
      library.create(res.plan);
      addToast(res.migrated ? "Plano do montador antigo convertido e aberto." : `“${res.plan.name}” importado.`, "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Não foi possível ler o arquivo.", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onTemplate = (key: TemplateKey, target: TemplateTarget) => {
    if (target === "new-plan") {
      const p = planFromTemplate(newPlan(plan.alliance), key);
      library.create({ ...p, name: `${key === "custom" ? "Nova estratégia" : `Estratégia ${p.scenarios[0].name}`}` });
      return;
    }
    if (target === "scenario") {
      commit(applyTemplateToScenario(plan, key));
      setSelection(null);
      return;
    }
    const allies = scenario.robots.filter((r) => r.side === "ally");
    const s = buildTemplateScenario(key, plan.alliance, [allies[0]?.team ?? "", allies[1]?.team ?? ""]);
    commit({ ...plan, scenarios: [...plan.scenarios, s], activeScenario: s.id });
  };

  const setAlliance = (a: Alliance) => {
    if (a === plan.alliance) return;
    commit(switchAlliance(plan, a));
    addToast(`Aliança ${a === "red" ? "vermelha" : "azul"}: a arena e o plano foram espelhados.`, "info");
  };

  const deleteScenario = async () => {
    if (plan.scenarios.length < 2) return;
    const ok = await confirm({ title: `Excluir o cenário “${scenario.name}”?`, message: "Os outros cenários continuam. Dá para desfazer com Ctrl+Z.", confirmLabel: "Excluir" });
    if (!ok) return;
    const rest = plan.scenarios.filter((s) => s.id !== scenario.id);
    commit({ ...plan, scenarios: rest, activeScenario: rest[0].id });
    setSelection(null);
  };

  const fileMenu = (
    <ToolMenu
      label="Arquivo"
      icon={<FolderOpen />}
      align="end"
      items={[
        { label: "Meus planejamentos", icon: <FolderOpen />, onSelect: () => setLibraryOpen(true) },
        { label: "Novo a partir de modelo", icon: <LayoutTemplate />, onSelect: () => setTemplatesOpen(true) },
        "divider",
        { label: "Importar .json", icon: <FileUp />, onSelect: () => fileRef.current?.click() },
        { label: "Salvar .json", icon: <FileDown />, onSelect: exportJson },
        { label: "Exportar arena (PNG)", icon: <ImageDown />, onSelect: exportPng },
        { label: "Imprimir briefing", icon: <Printer />, onSelect: () => setPrinting(true) },
        "divider",
        { label: "Atalhos de teclado", icon: <Keyboard />, hint: "?", onSelect: () => setShortcutsOpen(true) },
      ]}
    />
  );

  const toolHint = TOOLS.find((t) => t.key === tool)?.hint ?? "";
  const ph = scenario.phases[phase];
  const emptyPhase = ph.paths.length + ph.objectives.length + ph.cycles.length + ph.regions.length + ph.notes.length + ph.drawings.length === 0;

  const toolButtons = (orientation: "v" | "h") =>
    TOOLS.map((t) => (
      <IconButton
        key={t.key}
        size="md"
        label={`${t.label} (${t.shortcut}) — ${t.hint}`}
        icon={t.icon}
        active={tool === t.key}
        onClick={() => setTool(t.key)}
        className={cn(orientation === "h" && "shrink-0")}
      />
    ));

  const properties = (
    <PropertiesPanel
      plan={plan}
      scenario={scenario}
      phase={phase}
      selection={selection}
      onSelect={setSelection}
      onChange={commit}
      onAddOpponent={() => commit(addOpponent(plan))}
      onRemoveRobot={(id) => {
        commit(removeRobot(plan, id));
        setSelection(null);
      }}
      onCarryForward={() => {
        commit(carryPosesForward(plan, phase));
        addToast("Posições finais copiadas para a próxima fase.", "success");
      }}
    />
  );
  const score = <ScorePanel plan={plan} scenario={scenario} est={est} onChange={commit} />;

  return (
    <ToolScope className="overflow-hidden rounded-xl border border-base-300 pb-16 lg:pb-0">
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />

      {/* ------------------------------------------------ cabeçalho */}
      <header className="flex flex-wrap items-center gap-2 border-b border-base-300 bg-base-100 px-3 py-2">
        <span className="h-7 w-1.5 shrink-0 rounded-full" style={{ background: plan.alliance === "red" ? "#ef4444" : "#3b82f6" }} aria-hidden />
        <input
          value={plan.name}
          onChange={(e) => live({ ...plan, name: e.target.value.slice(0, 80) })}
          onFocus={checkpoint}
          aria-label="Nome do planejamento"
          className="min-w-0 max-w-[16rem] flex-1 rounded-md bg-transparent px-1.5 py-1 text-[15px] font-bold outline-none hover:bg-base-200/60 focus:bg-base-200/60 focus:ring-2 focus:ring-primary/20"
        />
        <input
          value={plan.match}
          onChange={(e) => live({ ...plan, match: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10) })}
          onFocus={checkpoint}
          placeholder="Partida"
          aria-label="Partida (ex.: Q12)"
          className="h-8 w-20 rounded-md border border-base-300 bg-base-100 px-2 font-mono text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <Segmented
          label="Cor da aliança"
          value={plan.alliance}
          onChange={setAlliance}
          options={[
            { value: "red", label: <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-[#ef4444]" />Vermelha</span> },
            { value: "blue", label: <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-[#3b82f6]" />Azul</span> },
          ]}
        />
        <span className="flex-1" />
        <div className="hidden items-center gap-1 sm:flex">
          <RpBadges est={est} compact />
          <span className="ml-1 font-mono text-[15px] font-black tabular-nums">{est.score.total}</span>
          <span className="text-[11px] text-base-content/50">pts</span>
        </div>
        {fileMenu}
        <ToolButton variant="primary" size="md" icon={<Presentation />} onClick={() => setBriefing(true)}>
          Briefing
        </ToolButton>
      </header>

      {/* ------------------------------------------------ cenários */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-base-300 bg-base-100 px-3">
        <div role="tablist" aria-label="Cenários" className="contents">
        {plan.scenarios.map((s) => {
          const on = s.id === scenario.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                commit({ ...plan, activeScenario: s.id });
                setSelection(null);
              }}
              onDoubleClick={() => setScenarioDialog("rename")}
              className={cn(
                "-mb-px h-9 shrink-0 border-b-2 px-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                on ? "border-primary text-base-content" : "border-transparent text-base-content/55 hover:text-base-content",
              )}
            >
              {s.name}
            </button>
          );
        })}
        </div>
        <ToolMenu
          label=""
          title="Adicionar cenário"
          icon={<Plus />}
          items={[
            { label: "Duplicar este cenário", icon: <Copy />, onSelect: () => setScenarioDialog("duplicate") },
            { label: "Novo cenário em branco", icon: <Plus />, onSelect: () => setScenarioDialog("new") },
            { label: "Novo cenário de um modelo", icon: <LayoutTemplate />, onSelect: () => setTemplatesOpen(true) },
            "divider",
            { label: "Renomear cenário", icon: <Pencil />, onSelect: () => setScenarioDialog("rename") },
            { label: "Excluir cenário", icon: <Trash2 />, danger: true, disabled: plan.scenarios.length < 2, onSelect: deleteScenario },
          ]}
          className="shrink-0"
        />
      </div>

      {/* ------------------------------------------------ área principal */}
      <div className="lg:grid lg:h-[calc(100dvh-9rem)] lg:min-h-[640px] lg:grid-cols-[3.25rem_minmax(0,1fr)_19rem]">
        {/* toolbar lateral (desktop) */}
        <nav aria-label="Ferramentas de edição" className="hidden flex-col items-center gap-1 border-r border-base-300 bg-base-100 py-2 lg:flex">
          {toolButtons("v")}
          <span className="my-1 h-px w-7 bg-base-300" aria-hidden />
          <IconButton size="md" label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
          <IconButton size="md" label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
        </nav>

        {/* arena + linha do tempo */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <div className="relative min-h-0 flex-1 bg-base-200/50 p-2">
            <Arena
              ref={arenaRef}
              plan={plan}
              scenario={scenario}
              phase={phase}
              tool={tool}
              selection={selection}
              onSelect={setSelection}
              onChange={onArenaChange}
              checkpoint={checkpoint}
              showGrid={showGrid}
              showNotes={showNotes}
              showPaths={showPaths}
              playT={pb.active ? pb.t : null}
              conflicts={conflicts}
              crossings={crossings}
              inkColor={plan.alliance === "red" ? "#b91c1c" : "#1d4ed8"}
              className="mx-auto block aspect-square h-auto max-h-full w-full max-w-full select-none lg:h-full lg:w-auto"
            />
            <div className="absolute right-3 top-3 flex flex-col gap-1 rounded-lg border border-base-300 bg-base-100/90 p-1 shadow-sm backdrop-blur">
              <IconButton size="xs" label="Aproximar" icon={<ZoomIn />} onClick={() => arenaRef.current?.zoomBy(1.25)} />
              <IconButton size="xs" label="Afastar" icon={<ZoomOut />} onClick={() => arenaRef.current?.zoomBy(0.8)} />
              <IconButton size="xs" label="Restaurar enquadramento" icon={<Maximize2 />} onClick={() => arenaRef.current?.resetView()} />
              <span className="mx-1 h-px bg-base-300" aria-hidden />
              <IconButton size="xs" label={showGrid ? "Ocultar grade" : "Mostrar grade"} icon={<Grid3x3 />} active={showGrid} onClick={() => setShowGrid((v) => !v)} />
              <IconButton size="xs" label={showPaths ? "Ocultar trajetórias" : "Mostrar trajetórias"} icon={<Route />} active={showPaths} onClick={() => setShowPaths((v) => !v)} />
              <IconButton size="xs" label={showNotes ? "Ocultar anotações" : "Mostrar anotações"} icon={showNotes ? <Eye /> : <EyeOff />} active={showNotes} onClick={() => setShowNotes((v) => !v)} />
            </div>
            {emptyPhase && !pb.active && (
              <p className="pointer-events-none absolute bottom-3 left-1/2 max-w-[90%] -translate-x-1/2 rounded-full bg-base-100/95 px-3 py-1.5 text-center text-[12px] text-base-content/70 shadow-sm motion-safe:animate-pop">
                {phaseInfo(phase).short} vazio. {tool === "select" ? "Use Trajetória (P) e arraste a partir de um robô." : toolHint}
              </p>
            )}
          </div>
          <div className="border-t border-base-300 bg-base-100 px-3 py-2">
            <Timeline
              scenario={scenario}
              phase={phase}
              onPhase={changePhase}
              playback={pb}
              duration={duration}
              conflictCount={conflicts.length}
              playAll={playAll}
              onPlayAll={setPlayAll}
              onCarryForward={() => {
                commit(carryPosesForward(plan, phase));
                addToast("Posições finais copiadas para a próxima fase.", "success");
              }}
              onCopyPhase={(to) => {
                commit(copyPhaseInto(plan, phase, to));
                addToast(`Conteúdo copiado para ${phaseInfo(to).label}.`, "success");
              }}
            />
          </div>
          <StatusBar>
            <StatusItem label="ferramenta">{TOOLS.find((t) => t.key === tool)?.label}</StatusItem>
            <span className="hidden truncate sm:inline">{toolHint}</span>
            {crossings.length > 0 && <StatusItem label="cruzamentos">{crossings.length}</StatusItem>}
            {conflicts.length > 0 && <StatusItem tone="error" label="conflitos">{conflicts.length}</StatusItem>}
            <span className="ml-auto">Salvo só neste dispositivo</span>
          </StatusBar>
        </section>

        {/* painéis (desktop) */}
        <aside className="hidden min-h-0 flex-col gap-2 overflow-y-auto [&>*]:shrink-0 border-l border-base-300 bg-base-200/40 p-2 lg:flex">
          <Panel title="Propriedades" icon={<Settings2 />} collapsible>
            {properties}
          </Panel>
          <Panel title="Pontuação estimada" icon={<Trophy />} collapsible defaultOpen>
            {score}
          </Panel>
          <Panel title="Observações gerais" collapsible defaultOpen={false}>
            <textarea
              value={plan.notes}
              maxLength={2000}
              rows={3}
              onFocus={checkpoint}
              onChange={(e) => live({ ...plan, notes: e.target.value })}
              aria-label="Observações gerais"
              className="w-full resize-y rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </Panel>
        </aside>
      </div>

      {/* ------------------------------------------------ toolbar inferior (celular/tablet) */}
      <nav aria-label="Ferramentas de edição" className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 border-t border-base-300 bg-base-100/95 px-2 py-1.5 backdrop-blur lg:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">{toolButtons("h")}</div>
        <IconButton size="md" label="Desfazer" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
        <ToolButton size="sm" icon={<Settings2 />} onClick={() => setSheet("props")} active={!!selection}>
          <span className="sr-only sm:not-sr-only">Propriedades</span>
        </ToolButton>
        <ToolButton size="sm" icon={<Trophy />} onClick={() => setSheet("score")}>
          <span className="font-mono">{est.score.total}</span>
        </ToolButton>
      </nav>
      <BottomSheet open={sheet === "props"} onClose={() => setSheet(null)} title="Propriedades">
        {properties}
      </BottomSheet>
      <BottomSheet open={sheet === "score"} onClose={() => setSheet(null)} title="Pontuação estimada">
        {score}
        <label className="mt-3 block text-[11px] font-semibold text-base-content/60">
          Observações gerais
          <textarea
            value={plan.notes}
            maxLength={2000}
            rows={3}
            onFocus={checkpoint}
            onChange={(e) => live({ ...plan, notes: e.target.value })}
            className="mt-1 w-full resize-y rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] font-normal focus:border-primary focus:outline-none"
          />
        </label>
      </BottomSheet>

      {/* ------------------------------------------------ diálogos */}
      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        library={library}
        noun={{ one: "estratégia", many: "estratégias", gender: "a" }}
        icon={<Route />}
        onNew={() => setTemplatesOpen(true)}
      />
      <TemplatesDialog open={templatesOpen} onClose={() => setTemplatesOpen(false)} onPick={onTemplate} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} groups={SHORTCUTS} />
      {scenarioDialog && (
        <ScenarioNameDialog
          open
          title={scenarioDialog === "rename" ? "Renomear cenário" : scenarioDialog === "duplicate" ? "Duplicar cenário" : "Novo cenário"}
          initial={scenarioDialog === "rename" ? scenario.name : scenarioDialog === "duplicate" ? `${scenario.name} (variação)` : "Parceiro com capacidade limitada"}
          confirmLabel={scenarioDialog === "rename" ? "Salvar" : "Criar"}
          onClose={() => setScenarioDialog(null)}
          onConfirm={(name) => {
            if (scenarioDialog === "rename") commit({ ...plan, scenarios: plan.scenarios.map((s) => (s.id === scenario.id ? { ...s, name } : s)) });
            else if (scenarioDialog === "duplicate") commit(duplicateScenario(plan, scenario.id, name));
            else {
              const allies = scenario.robots.filter((r) => r.side === "ally");
              const s = newScenario(plan.alliance, name, [allies[0]?.team ?? "", allies[1]?.team ?? ""]);
              commit({ ...plan, scenarios: [...plan.scenarios, s], activeScenario: s.id });
            }
            setSelection(null);
          }}
        />
      )}
      {confirmDialog}
      {briefing && <Briefing plan={plan} scenario={scenario} est={est} initialPhase={phase} onClose={() => setBriefing(false)} onPrint={() => setPrinting(true)} />}
      {printing && <PrintSheet plan={plan} scenario={scenario} est={est} />}
    </ToolScope>
  );
}
