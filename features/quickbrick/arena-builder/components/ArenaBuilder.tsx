"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { toolButton } from "@/components/kit";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ClipboardList,
  Dices,
  Download,
  Eraser,
  FileJson,
  FilePlus2,
  FolderInput,
  FolderOpen,
  Gamepad2,
  Keyboard,
  Map as MapIcon,
  Redo2,
  Sparkles,
  Undo2,
  Upload,
} from "lucide-react";
import { ArenaRoundOpener } from "@/features/quickdoc/components/OpenInQuickDoc";
import { useUndoable, useUndoShortcuts } from "@/lib/hooks/useUndoable";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import { analyzePath, analyzeRescue, gapLimitCm, type Check } from "@/features/quickbrick/arena-builder/lib/analysis";
import { download, svgToPng } from "@/features/quickbrick/arena-builder/lib/export";
import { bridgeProject, defaultProject, sampleProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { emptyTile } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { ARENA_LIBRARY } from "@/features/quickbrick/obr-resgate/lib/arena";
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
import MaterialsDialog from "./MaterialsDialog";
import StatsPanel from "./StatsPanel";
import { shuffleArena, shuffleRoom } from "@/features/quickbrick/arena-builder/lib/variation";
import {
  IconButton,
  Segmented,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolInput,
  ToolMenu,
  ToolScope,
  Toolbar,
  ToolbarDivider,
  ToolbarGroup,
  ToolbarSpacer,
  useToolConfirm,
  type ToolMenuItem,
} from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";

const Arena3D = dynamic(() => import("./Arena3D"), {
  ssr: false,
  loading: () => <div className="grid h-[60vh] place-items-center text-sm text-base-content/60">Montando a arena em 3D…</div>,
});

const SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Ladrilhos",
    items: [
      { keys: ["1", "…", "9"], label: "Apagar (1) ou pintar com o ladrilho" },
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
      { keys: ["L"], label: "Traçar a linha arrastando" },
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

type Undoable = ReturnType<typeof useUndoable<Project>>;

/**
 * Menu Arquivo: itens próprios de quem usa o editor (biblioteca, caderno) e
 * as ações comuns pelo nome, montadas dentro do editor.
 */
type FileAction = "open-file" | "save-file" | "sample" | "bridge" | "reset";
type FileMenuEntry = ToolMenuItem | FileAction;
const COMMON_FILE_ACTIONS: FileMenuEntry[] = ["divider", "open-file", "save-file", "sample", "bridge", "divider", "reset"];

/**
 * Criador de Arenas na página pública: várias arenas guardadas no navegador
 * (biblioteca local `obr-arena-builder`).
 */
export default function ArenaBuilder() {
  const [libraryOpen, setLibraryOpen] = useState(false);
  // A ponte por ref permite que a biblioteca atualize o estado após a inicialização.
  const resetRef = useRef<(p: Project) => void>(() => {});
  const library = useLocalLibrary<Project>(
    { ...ARENA_LIBRARY, withName: (p, name) => ({ ...p, name }) },
    (p) => resetRef.current(p),
  );
  const undoable = useUndoable<Project>(() => library.initial);
  const { commit } = undoable;
  useLayoutEffect(() => {
    resetRef.current = (p) => commit(p);
  }, [commit]);
  useLibraryAutosave(library, undoable.value);
  const [recording, setRecording] = useState(false);

  return (
    <ArenaWorkspace
      // trocar de arena recomeça seleção, foco e aba
      key={library.id}
      simulate={`/obr/simulador?arena=my:${encodeURIComponent(library.id)}`}
      undoable={undoable}
      onImport={(p) => library.create(p)}
      fileMenu={[
        { label: "Minhas arenas…", icon: <FolderOpen />, onSelect: () => setLibraryOpen(true) },
        { label: "Nova arena", icon: <FilePlus2 />, onSelect: () => library.create({ ...defaultProject(), name: "Nova arena" }) },
        { label: "Registrar rodada nesta arena", icon: <ClipboardList />, onSelect: () => setRecording(true) },
        ...COMMON_FILE_ACTIONS,
      ]}
      dialogs={
        <>
          <LibraryDialog
            open={libraryOpen}
            onClose={() => setLibraryOpen(false)}
            library={library}
            noun={{ one: "arena", many: "arenas", gender: "a" }}
            icon={<MapIcon />}
            onNew={() => library.create({ ...defaultProject(), name: "Nova arena" })}
          />
          {recording && <ArenaRoundOpener arena={undoable.value} onFail={() => setRecording(false)} />}
        </>
      }
    />
  );
}

/**
 * Criador de Arenas dentro do caderno do QuickBrick Studio (OBR Resgate).
 * A arena vive no diagrama: cada mudança vai para `onChange` (autosave do
 * caderno). Dá para trazer uma arena da biblioteca do navegador.
 */
export function NotebookArenaBuilder({
  initial,
  onChange,
}: {
  initial: Project | null;
  onChange: (arena: Project) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const undoable = useUndoable<Project>(() => initial ?? defaultProject());
  const [session, setSession] = useState(0);
  useChangeNotifier(undoable.value, onChange);

  const replace = (p: Project) => {
    undoable.commit(p);
    setSession((n) => n + 1);
  };

  return (
    <ArenaWorkspace
      key={session}
      undoable={undoable}
      onImport={replace}
      fileMenu={[
        { label: "Trazer do Criador de Arenas…", icon: <FolderInput />, onSelect: () => setPickerOpen(true) },
        ...COMMON_FILE_ACTIONS,
      ]}
      dialogs={
        pickerOpen && (
          <BrowserArenaPicker
            onClose={() => setPickerOpen(false)}
            onPick={(p) => {
              replace(p);
              setPickerOpen(false);
            }}
          />
        )
      }
    />
  );
}

/** Lista as arenas guardadas no navegador pelo Criador de Arenas (somente leitura). */
function BrowserArenaPicker({ onClose, onPick }: { onClose: () => void; onPick: (p: Project) => void }) {
  const [lib] = useState(() => {
    try {
      return typeof window !== "undefined" ? createLibrary<Project>(window.localStorage, ARENA_LIBRARY) : null;
    } catch {
      return null;
    }
  });
  const [items] = useState<LibraryItem[]>(() => lib?.list() ?? []);
  const { addToast } = useToast();

  return (
    <ToolDialog
      open
      onClose={onClose}
      title="Trazer do Criador de Arenas"
      description="Arenas salvas neste navegador em /obr/quickbrick/criador-de-arenas. Uma cópia vai para o caderno; a original não muda."
      size="md"
    >
      {items.length === 0 ? (
        <ToolEmpty
          icon={<MapIcon />}
          title="Nenhuma arena neste navegador"
          description="Monte uma arena no Criador de Arenas (ou abra um arquivo .json) e volte aqui."
        />
      ) : (
        <ul className="space-y-1.5 pb-2">
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-base-300 px-3 py-2 text-left text-sm transition hover:border-primary/50 hover:bg-primary/5"
                onClick={() => {
                  const p = lib?.load(it.id);
                  if (!p) return addToast("Não foi possível ler esta arena.", "error");
                  onPick(p);
                  addToast(`Arena “${p.name}” copiada para o caderno. Dá para desfazer com Ctrl+Z.`);
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <MapIcon className="size-4 shrink-0 text-primary" />
                  <span className="truncate font-semibold">{it.name}</span>
                </span>
                <span className="shrink-0 text-xs text-base-content/50">
                  {it.updatedAt ? new Date(it.updatedAt).toLocaleDateString("pt-BR") : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </ToolDialog>
  );
}

function ArenaWorkspace({
  undoable,
  onImport,
  fileMenu,
  dialogs,
  simulate,
}: {
  /** endereço do simulador com esta arena (só na página pública) */
  simulate?: string;
  undoable: Undoable;
  onImport: (p: Project) => void;
  fileMenu: FileMenuEntry[];
  dialogs?: ReactNode;
}) {
  const [tab, setTab] = useState<"path" | "rescue" | "3d">("path");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [mode, setMode] = useState<Mode>("select");
  const [brush, setBrush] = useState<Tile>({ ...emptyTile(), shape: "straight" });
  /** desenho do percurso no momento em que a folha foi aberta */
  const [sheet, setSheet] = useState<{ map: string | null } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [focus, setFocus] = useState<Check | null>(null);
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const fileInput = useRef<HTMLInputElement>(null);
  const { value: project, live, commit, checkpoint, undo, redo, canUndo, canRedo } = undoable;

  /* ------------------------------ histórico ------------------------------ */
  useUndoShortcuts(undo, redo);
  useShortcutKey(useCallback(() => setShortcutsOpen(true), []));

  /* ------------------------------- ações ------------------------------- */
  const slug = project.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "arena";

  const pathSvg = useRef<SVGSVGElement | null>(null);
  const rescueSvg = useRef<SVGSVGElement | null>(null);

  function openSheet() {
    const svg = pathSvg.current?.cloneNode(true) as SVGSVGElement | undefined;
    svg?.querySelectorAll(".no-export").forEach((n) => n.remove());
    svg?.removeAttribute("style");
    setSheet({ map: svg ? new XMLSerializer().serializeToString(svg) : null });
  }

  /** outra disposição com a mesma pontuação, como o árbitro faz no evento */
  function shuffle() {
    commit(tab === "rescue" ? { ...project, rescue: shuffleRoom(project) } : shuffleArena(project));
    setSelection(null);
    addToast(tab === "rescue" ? "Áreas e vítimas em outro lugar. Ctrl+Z desfaz." : "Elementos, áreas e vítimas em outro lugar, com a mesma pontuação máxima. Ctrl+Z desfaz.");
  }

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
      onImport(p);
      addToast(`Arena “${p.name}” aberta.`);
    } catch {
      addToast("Arquivo inválido: não parece uma arena do Criador de Arenas.");
    }
  }

  function loadSample(build: () => Project = sampleProject) {
    commit(build());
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

  const common: Record<FileAction, ToolMenuItem> = {
    "open-file": { label: "Abrir arquivo .json…", icon: <Upload />, onSelect: () => fileInput.current?.click() },
    "save-file": { label: "Salvar arquivo .json", icon: <FileJson />, onSelect: exportJson },
    sample: { label: "Carregar exemplo", icon: <Sparkles />, onSelect: () => loadSample() },
    bridge: { label: "Carregar exemplo com ponte", icon: <Sparkles />, onSelect: () => loadSample(bridgeProject) },
    reset: { label: "Limpar a arena", icon: <Eraser />, danger: true, onSelect: () => void reset_() },
  };
  const menu = fileMenu.map((e) => (typeof e === "string" && e !== "divider" ? common[e] : e));

  const rules = (
    <section aria-label="Regras" className="flex flex-wrap gap-2 rounded-lg border border-base-300 bg-base-100 p-3 [&>*]:flex-1">
      <Segmented
        label="Etapa"
        value={project.stage ?? "regional"}
        onChange={(v) => {
          const { stage: _old, ...rest } = project;
          commit(v === "nacional" ? { ...rest, stage: v } : rest);
        }}
        options={[
          { value: "regional", label: "Estadual", title: "Regional e Estadual" },
          { value: "nacional", label: "Nacional" },
        ]}
      />
      <Segmented
        label="Nível"
        value={String(project.level) as "1" | "2"}
        onChange={(v) => commit({ ...project, level: Number(v) as 1 | 2 })}
        options={([1, 2] as const).map((level) => ({
          value: String(level) as "1" | "2",
          label: `Nível ${level}`,
          title: `Nível ${level}: gap até ${gapLimitCm({ ...project, level })} cm, barreira de ${level === 1 ? "5 mm" : "6 cm"}`,
        }))}
      />
    </section>
  );

  return (
    <ToolScope className="mx-auto flex w-full flex-col gap-3 rounded-lg bg-transparent">
      {dialog}
      {dialogs}
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} groups={SHORTCUTS} />
      {sheet && <MaterialsDialog project={project} slug={slug} map={sheet.map} onClose={() => setSheet(null)} />}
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
        <Toolbar label="Arena" className="flex-wrap gap-2 rounded-lg border-b-0 px-3 py-2">
          <ToolbarGroup className="min-w-0 flex-wrap gap-2">
            <ToolMenu label="Arquivo" icon={<FolderOpen />} items={menu} />
            <ToolInput
              aria-label="Nome da arena"
              icon={<MapIcon />}
              className="w-44"
              value={project.name}
              placeholder="Nome da arena"
              onChange={(e) => live({ ...project, name: e.target.value })}
              onFocus={checkpoint}
            />
            <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
            <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
            <IconButton label="Atalhos de teclado (?)" icon={<Keyboard />} onClick={() => setShortcutsOpen(true)} />
          </ToolbarGroup>
          <ToolbarSpacer />
          <Segmented
            label="Área"
            value={tab}
            onChange={setTab}
            options={[
              { value: "path", label: "Percurso" },
              { value: "rescue", label: "Sala de resgate" },
              { value: "3d", label: "3D" },
            ]}
          />
          <ToolbarSpacer />
          <ToolbarGroup className="min-w-0 flex-wrap gap-1">
            {tab !== "3d" && (
              <ToolButton icon={<Dices />} onClick={shuffle} disabled={!pathAnalysis.tileCount} title="Muda os elementos de lugar e sorteia a sala, sem mudar a pontuação máxima">
                Sortear variação
              </ToolButton>
            )}
            {tab === "path" && (
              <ToolButton icon={<ClipboardList />} onClick={openSheet} disabled={!pathAnalysis.tileCount}>
                Folha de montagem
              </ToolButton>
            )}
            {tab !== "3d" && <IconButton label={`Baixar imagem ${tab === "path" ? "do percurso" : "da sala"}`} icon={<Download />} onClick={exportPng} />}
            {simulate && (
              <Link href={simulate} className={toolButton({ variant: "primary" })}>
                <Gamepad2 /> Simular
              </Link>
            )}
          </ToolbarGroup>
        </Toolbar>
      </div>

      {/* -------------------------------- corpo -------------------------------- */}
      {tab === "3d" ? (
        <div className="rounded-lg border border-base-300 bg-base-100 p-3">
          <Arena3D key={JSON.stringify([project.roomPos, project.boards.map((b) => [b.col, b.row])])} project={project} />
        </div>
      ) : tab === "path" ? (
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
          sidebar={
            <>
              {rules}
              <StatsPanel path={pathAnalysis} rescue={rescueChecks} focused={focused?.text ?? null} onShow={showCheck} />
            </>
          }
        />
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <RescueEditor project={project} commit={commit} live={live} checkpoint={checkpoint} svgRef={rescueSvg} />
          <div className="flex flex-col gap-3 xl:sticky xl:top-[calc(var(--stage-nav-h)+1rem)]">{rules}<StatsPanel path={pathAnalysis} rescue={rescueChecks} focused={focused?.text ?? null} onShow={showCheck} /></div>
        </div>
      )}
    </ToolScope>
  );
}
