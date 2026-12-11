"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eraser,
  FileJson,
  FilePlus2,
  FolderOpen,
  Keyboard,
  Map as MapIcon,
  Redo2,
  Sparkles,
  Undo2,
  Upload,
} from "lucide-react";
import { useUndoable, useUndoShortcuts } from "@/lib/hooks/useUndoable";
import { analyzePath, analyzeRescue, type Check } from "@/features/quickbrick/arena-builder/lib/analysis";
import { download, svgToPng } from "@/features/quickbrick/arena-builder/lib/export";
import { defaultProject, sampleProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { emptyTile } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import {
  LibraryDialog,
  ShortcutsDialog,
  useLibraryAutosave,
  useLocalLibrary,
  useShortcutKey,
  type ShortcutGroup,
} from "@/features/quickbrick/shared/components/LocalLibrary";
import PathEditor, { type Mode, type Selection } from "./PathEditor";
import RescueEditor from "./RescueEditor";
import StatsPanel from "./StatsPanel";
import {
  IconButton,
  Segmented,
  ToolButton,
  ToolInput,
  ToolMenu,
  ToolScope,
  Toolbar,
  ToolbarDivider,
  ToolbarGroup,
  ToolbarSpacer,
  useToolConfirm,
} from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";

const SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Ladrilhos",
    items: [
      { keys: ["1", "…", "9"], label: "Pintar com a peça (vazio, reta, curva…)" },
      { keys: ["R"], label: "Girar 90° (Shift+R volta)" },
      { keys: ["Del"], label: "Apagar o ladrilho" },
      { keys: ["Ctrl", "C"], label: "Copiar o ladrilho selecionado" },
      { keys: ["Ctrl", "V"], label: "Colar no ladrilho selecionado" },
      { keys: ["←", "↑", "→", "↓"], label: "Andar entre ladrilhos" },
      { keys: ["Duplo clique"], label: "Girar o ladrilho" },
    ],
  },
  {
    title: "Pincel",
    items: [
      { keys: ["B"], label: "Alternar entre Selecionar e Pintar" },
      { keys: ["Esc"], label: "Parar de pintar" },
      { keys: ["I"], label: "Conta-gotas: ladrilho selecionado vira pincel" },
      { keys: ["Alt", "clique"], label: "Conta-gotas direto no mapa" },
      { keys: ["arrastar"], label: "Pintar vários ladrilhos (modo Pincel)" },
    ],
  },
  {
    title: "Arena",
    items: [
      { keys: ["Ctrl", "Z"], label: "Desfazer" },
      { keys: ["Ctrl", "Shift", "Z"], label: "Refazer" },
      { keys: ["+", "−"], label: "Aproximar e afastar" },
      { keys: ["Esc"], label: "Limpar a seleção" },
      { keys: ["?"], label: "Esta lista" },
    ],
  },
];

export default function ArenaBuilder() {
  const [tab, setTab] = useState<"path" | "rescue">("path");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [mode, setMode] = useState<Mode>("select");
  const [brush, setBrush] = useState<Tile>({ ...emptyTile(), shape: "straight" });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [focus, setFocus] = useState<Check | null>(null);
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const fileInput = useRef<HTMLInputElement>(null);

  /* ------------------------- arquivos no navegador ------------------------- */
  // A ponte por ref permite que a biblioteca atualize o estado após a inicialização.
  const resetRef = useRef<(p: Project) => void>(() => {});
  const library = useLocalLibrary<Project>(
    {
      ns: "obr-arena-builder",
      legacyKey: "obr-arena-builder:v1",
      sanitize: sanitizeProject,
      fallback: defaultProject,
      nameOf: (p) => p.name,
      withName: (p, name) => ({ ...p, name }),
    },
    (p) => resetRef.current(p),
  );
  const { value: project, live, commit, checkpoint, undo, redo, canUndo, canRedo } = useUndoable<Project>(
    () => library.initial,
  );
  useLayoutEffect(() => {
    resetRef.current = (p) => {
      commit(p);
      setSelection(null);
      setFocus(null);
    };
  }, [commit]);
  useLibraryAutosave(library, project);

  /* ------------------------------ histórico ------------------------------ */
  useUndoShortcuts(undo, redo);
  useShortcutKey(useCallback(() => setShortcutsOpen(true), []));

  /* ------------------------------- ações ------------------------------- */
  const slug = project.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "arena";

  const pathSvg = useRef<SVGSVGElement | null>(null);
  const rescueSvg = useRef<SVGSVGElement | null>(null);

  async function exportPng() {
    const svg = tab === "path" ? pathSvg.current : rescueSvg.current;
    if (!svg) return;
    try {
      await svgToPng(svg, `${slug}-${tab === "path" ? "percurso" : "sala-de-resgate"}.png`);
    } catch {
      addToast("Não foi possível gerar o PNG.");
    }
  }

  function exportJson() {
    download(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), `${slug}.arena-obr.json`);
    addToast("Arquivo salvo. Envie para a equipe ou abra em outro computador.");
  }

  async function importJson(file: File) {
    try {
      const p = sanitizeProject(JSON.parse(await file.text()));
      if (!p) throw new Error("inválido");
      library.create(p);
      addToast(`Arena “${p.name}” aberta.`);
    } catch {
      addToast("Arquivo inválido: não parece uma arena do Criador de Arenas.");
    }
  }

  function loadSample() {
    commit(sampleProject());
    setSelection(null);
    setFocus(null);
    addToast("Exemplo carregado. Dá para desfazer com Ctrl+Z.");
  }

  async function reset_() {
    const ok = await confirm({
      title: "Limpar toda a arena?",
      message: "O percurso e a sala de resgate voltam ao começo. Dá para desfazer com Ctrl+Z.",
      confirmLabel: "Limpar tudo",
      intent: "danger",
    });
    if (!ok) return;
    commit({ ...defaultProject(), name: project.name });
    setSelection(null);
    setFocus(null);
    addToast("Arena limpa.");
  }

  const pathAnalysis = useMemo(() => analyzePath(project), [project]);
  const rescueChecks = useMemo(() => analyzeRescue(project.rescue), [project.rescue]);
  const allChecks = [...pathAnalysis.checks, ...rescueChecks];

  // um problema clicado continua destacado enquanto ainda existir
  const focused = focus && allChecks.find((c) => c.text === focus.text);

  function showCheck(c: Check) {
    if (focused?.text === c.text) return setFocus(null);
    setFocus(c);
    setTab("path");
    const first = c.cells?.[0];
    if (first) {
      setMode("select");
      setSelection(first);
    }
  }

  return (
    <ToolScope className="mx-auto flex w-full flex-col gap-4 rounded-lg bg-transparent px-4">
      {dialog}
      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        library={library}
        noun={{ one: "arena", many: "arenas", gender: "a" }}
        icon={<MapIcon />}
        onNew={() => library.create({ ...defaultProject(), name: "Nova arena" })}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} groups={SHORTCUTS} />
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importJson(f);
          e.target.value = "";
        }}
      />

      <div className="rounded-lg border border-base-300 bg-base-100">
        <Toolbar label="Arena" className="gap-2 rounded-lg border-b-0 px-3 py-2">
          <ToolbarGroup className="gap-2">
            <ToolMenu
              label="Arquivo"
              icon={<FolderOpen />}
              items={[
                { label: "Minhas arenas…", icon: <FolderOpen />, onSelect: () => setLibraryOpen(true) },
                { label: "Nova arena", icon: <FilePlus2 />, onSelect: () => library.create({ ...defaultProject(), name: "Nova arena" }) },
                "divider",
                { label: "Abrir arquivo .json…", icon: <Upload />, onSelect: () => fileInput.current?.click() },
                { label: "Salvar arquivo .json", icon: <FileJson />, onSelect: exportJson },
                { label: "Carregar exemplo", icon: <Sparkles />, onSelect: loadSample },
                "divider",
                { label: "Limpar a arena", icon: <Eraser />, danger: true, onSelect: reset_ },
              ]}
            />
            <ToolInput
              aria-label="Nome da arena"
              icon={<MapIcon />}
              className="w-52"
              value={project.name}
              placeholder="Nome da arena"
              onChange={(e) => live({ ...project, name: e.target.value })}
              onFocus={checkpoint}
            />
            <Segmented
              label="Nível"
              value={String(project.level) as "1" | "2"}
              onChange={(v) => commit({ ...project, level: Number(v) as 1 | 2 })}
              options={[
                { value: "1", label: "Nível 1", title: "Nível 1: gap até 10 cm, barreira de 5 mm" },
                { value: "2", label: "Nível 2", title: "Nível 2: gap até 15 cm, barreira de 6 cm" },
              ]}
            />
          </ToolbarGroup>
          <ToolbarSpacer />
          <Segmented
            label="Área"
            value={tab}
            onChange={setTab}
            options={[
              { value: "path", label: "Percurso" },
              { value: "rescue", label: "Sala de resgate" },
            ]}
          />
          <ToolbarSpacer />
          <ToolbarGroup className="gap-1">
            <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
            <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
            <IconButton label="Atalhos de teclado (?)" icon={<Keyboard />} onClick={() => setShortcutsOpen(true)} />
            <ToolbarDivider />
            <ToolButton variant="primary" icon={<Download />} onClick={exportPng} title={`Baixar imagem ${tab === "path" ? "do percurso" : "da sala"}`}>
              Exportar PNG
            </ToolButton>
          </ToolbarGroup>
        </Toolbar>
      </div>

      {/* -------------------------------- corpo -------------------------------- */}
      {tab === "path" ? (
        <PathEditor
          project={project}
          commit={commit}
          live={live}
          checkpoint={checkpoint}
          selection={selection}
          setSelection={setSelection}
          mode={mode}
          setMode={setMode}
          brush={brush}
          setBrush={setBrush}
          svgRef={pathSvg}
          onEditRescue={() => setTab("rescue")}
          highlight={focused?.cells}
          sidebar={<StatsPanel path={pathAnalysis} rescue={rescueChecks} focused={focused?.text ?? null} onShow={showCheck} />}
        />
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem] 2xl:grid-cols-[minmax(0,1fr)_19rem]">
          <RescueEditor project={project} commit={commit} live={live} checkpoint={checkpoint} svgRef={rescueSvg} />
          <div className="xl:sticky xl:top-[calc(var(--stage-nav-h)+1rem)]"><StatsPanel path={pathAnalysis} rescue={rescueChecks} focused={focused?.text ?? null} onShow={showCheck} /></div>
        </div>
      )}
    </ToolScope>
  );
}
