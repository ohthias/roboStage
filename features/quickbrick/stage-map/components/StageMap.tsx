"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, Download, Eraser, FileJson, FolderOpen, Import, Keyboard, Map as MapIcon, Redo2, Sparkles, Theater, Undo2, Upload } from "lucide-react";
import {
  IconButton,
  InlineAlert,
  Segmented,
  ListItem,
  ToolBadge,
  ToolDialog,
  ToolEmpty,
  ToolButton,
  ToolInput,
  ToolScope,
  Toolbar,
  ToolbarDivider,
  ToolbarGroup,
  ToolbarSpacer,
  useToolConfirm,
} from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";
import { useUndoable, useUndoShortcuts } from "@/lib/hooks/useUndoable";
import PathEditor, { type Mode, type Selection } from "@/features/quickbrick/arena-builder/components/PathEditor";
import { download, svgToPng } from "@/features/quickbrick/arena-builder/lib/export";
import { sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { emptyTile } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { analyze, defaultDoc, normAngle, sampleDoc, sanitizeDoc } from "@/features/quickbrick/stage-map/lib/stage";
import type { StageDoc } from "@/features/quickbrick/stage-map/lib/types";
import StageCanvas, { setPose, type StageSelection, type Tool, type ViewOptions } from "./StageCanvas";
import { SidePanel, ToolsPanel } from "./StagePanels";
import Timeline from "./Timeline";
import Rehearsal, { showElapsed } from "./Rehearsal";
import {
  LibraryDialog,
  ShortcutsDialog,
  StatusBar,
  StatusItem,
  useLibraryAutosave,
  useLocalLibrary,
  useShortcutKey,
  type ShortcutGroup,
} from "@/features/quickbrick/shared/components/LocalLibrary";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { defaultProject } from "@/features/quickbrick/arena-builder/lib/project";
import { fmtClock, showDuration } from "@/features/quickbrick/stage-map/lib/stage";

const ARENA_NS = "obr-arena-builder";

/** arenas salvas no Criador de Arenas deste navegador (para importar a pista) */
function arenaLibrary() {
  return createLibrary<Project>(window.localStorage, {
    ns: ARENA_NS,
    legacyKey: "obr-arena-builder:v1",
    sanitize: sanitizeProject,
    fallback: defaultProject,
    nameOf: (p) => p.name,
  });
}

const TOOL_LABEL: Record<Tool, string> = {
  select: "mover",
  tape: "fita",
  rect: "área",
  circle: "círculo",
  cross: "marca X",
  text: "texto",
  pen: "lápis",
  eraser: "borracha",
};

const SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Reprodução",
    items: [
      { keys: ["espaço"], label: "Tocar / pausar" },
      { keys: [",", "."], label: "Quadro anterior / próximo" },
      { keys: ["←", "→"], label: "Trocar de quadro (sem seleção)" },
      { keys: ["Shift", "←/→"], label: "Trocar de cena no ensaio" },
    ],
  },
  {
    title: "Palco",
    items: [
      { keys: ["←", "↑", "→", "↓"], label: "Mover o selecionado 1 cm" },
      { keys: ["Shift", "seta"], label: "Mover 10 cm" },
      { keys: ["Q", "E"], label: "Girar o ator 15° (Shift = 5°)" },
      { keys: ["Del"], label: "Tirar de cena / apagar" },
      { keys: ["Esc"], label: "Soltar a seleção" },
    ],
  },
  {
    title: "Fita",
    items: [
      { keys: ["Enter"], label: "Terminar a fita" },
      { keys: ["Backspace"], label: "Desfazer o último ponto" },
      { keys: ["Duplo clique"], label: "Terminar a fita" },
    ],
  },
  {
    title: "Arquivo",
    items: [
      { keys: ["Ctrl", "Z"], label: "Desfazer" },
      { keys: ["Ctrl", "Shift", "Z"], label: "Refazer" },
      { keys: ["?"], label: "Esta lista" },
    ],
  },
];

export default function StageMap() {
  const resetRef = useRef<(d: StageDoc) => void>(() => {});
  const library = useLocalLibrary<StageDoc>(
    {
      ns: "obr-stage-map",
      legacyKey: "obr-stage-map:v1",
      sanitize: sanitizeDoc,
      fallback: defaultDoc,
      nameOf: (d) => d.name,
      withName: (d, name) => ({ ...d, name }),
    },
    (d) => resetRef.current(d),
  );
  const { value: doc, ref: docRef, live, commit, checkpoint, undo, redo, canUndo, canRedo } = useUndoable<StageDoc>(
    () => library.initial,
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [rehearsing, setRehearsing] = useState(false);
  const [arenaPick, setArenaPick] = useState<LibraryItem[] | null>(null);
  useShortcutKey(useCallback(() => setShortcutsOpen(true), []));
  const [tab, setTab] = useState<"stage" | "track">("stage");
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();

  /* ------------------------------ cabeça de leitura ------------------------------ */
  const [head, setHead] = useState({ scene: 0, t: 0 });
  const headRef = useRef(head);
  useLayoutEffect(() => {
    headRef.current = head;
  }, [head]);
  const [playing, setPlaying] = useState(false);
  const [playAll, setPlayAll] = useState(false);
  const [loop, setLoop] = useState(false);

  const sceneIdx = Math.min(head.scene, doc.scenes.length - 1);
  const scene = doc.scenes[sceneIdx];
  const t = Math.min(head.t, Math.max(0, scene.frames.length - 1));
  const frameIdx = Math.abs(t - Math.round(t)) < 1e-6 ? Math.round(t) : null;

  const goTo = useCallback((s: number, tt: number) => {
    setPlaying(false);
    setHead({ scene: s, t: Math.max(0, tt) });
  }, []);

  /* ------------------------------ edição do palco ------------------------------ */
  const [tool, setTool] = useState<Tool>("select");
  const [ink, setInk] = useState({ color: "#f59e0b", width: 3 });
  const [view, setView] = useState<ViewOptions>({ grid: true, snap: true, trajectories: true, onion: true });
  const [selection, setSelection] = useState<StageSelection>(null);

  // abrir outro arquivo: zera histórico, cabeça de leitura e seleção
  useLayoutEffect(() => {
    resetRef.current = (d) => {
      commit(d);
      setPlaying(false);
      setHead({ scene: 0, t: 0 });
      setSelection(null);
    };
  }, [commit]);
  const stageSvg = useRef<SVGSVGElement | null>(null);

  /* ------------------------------ editor de pista (PathEditor) ------------------------------ */
  const [trackSel, setTrackSel] = useState<Selection | null>(null);
  const [trackMode, setTrackMode] = useState<Mode>("select");
  const [brush, setBrush] = useState<Tile>({ ...emptyTile(), shape: "straight" });
  const trackSvg = useRef<SVGSVGElement | null>(null);
  const commitTrack = useCallback((p: Project) => commit({ ...docRef.current, track: p }), [commit, docRef]);
  const liveTrack = useCallback((p: Project) => live({ ...docRef.current, track: p }), [live, docRef]);

  /* ------------------------------ persistência ------------------------------ */
  useLibraryAutosave(library, doc);

  useUndoShortcuts(undo, redo);

  /* ------------------------------ reprodução ------------------------------ */
  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const d = docRef.current;
    const h = headRef.current;
    const si = Math.min(h.scene, d.scenes.length - 1);
    // recomeça se estiver no fim
    if (h.t >= d.scenes[si].frames.length - 1 - 1e-6) {
      if (playAll && si < d.scenes.length - 1) setHead({ scene: si + 1, t: 0 });
      else setHead({ scene: playAll ? 0 : si, t: 0 });
    }
    setPlaying(true);
  }, [docRef, playAll, playing]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const d = docRef.current;
      const h = headRef.current;
      const si = Math.min(h.scene, d.scenes.length - 1);
      const s = d.scenes[si];
      const end = Math.max(0, s.frames.length - 1);
      let nt = h.t + dt / Math.max(0.1, s.frameDuration);
      let ns = si;
      if (nt >= end) {
        if (playAll && si < d.scenes.length - 1) {
          ns = si + 1;
          nt = 0;
        } else if (loop) {
          ns = playAll ? 0 : si;
          nt = 0;
        } else {
          setHead({ scene: si, t: end });
          setPlaying(false);
          return;
        }
      }
      setHead({ scene: ns, t: nt });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, playAll, loop, docRef]);

  /* ------------------------------ teclado ------------------------------ */
  useEffect(() => {
    if (tab !== "stage") return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (el?.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const d = docRef.current;
      const h = headRef.current;
      const si = Math.min(h.scene, d.scenes.length - 1);
      const s = d.scenes[si];
      const fi = Math.abs(h.t - Math.round(h.t)) < 1e-6 ? Math.round(h.t) : null;
      const k = e.key;

      if (k === " ") {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (k === ",") return goTo(si, Math.max(0, Math.ceil(h.t) - 1));
      if (k === ".") return goTo(si, Math.min(s.frames.length - 1, Math.floor(h.t) + 1));
      if (k === "Escape") {
        setSelection(null);
        return;
      }
      if (!selection) {
        if (k === "ArrowLeft") return goTo(si, Math.max(0, Math.ceil(h.t) - 1));
        if (k === "ArrowRight") return goTo(si, Math.min(s.frames.length - 1, Math.floor(h.t) + 1));
        return;
      }

      const step = e.shiftKey ? 10 : 1;
      const dir: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };

      if (selection.type === "actor") {
        const pose = fi !== null ? s.frames[fi].poses[selection.id] : undefined;
        if (k === "Delete" || k === "Backspace") {
          if (fi !== null && pose) {
            e.preventDefault();
            commit(setPose(d, si, fi, selection.id, null));
          }
          return;
        }
        if (!pose || fi === null) return;
        if (dir[k]) {
          e.preventDefault();
          commit(setPose(d, si, fi, selection.id, { ...pose, x: pose.x + dir[k][0], y: pose.y + dir[k][1] }));
        } else if (k === "q" || k === "Q" || k === "e" || k === "E") {
          const da = (k.toLowerCase() === "q" ? -1 : 1) * (e.shiftKey ? 5 : 15);
          commit(setPose(d, si, fi, selection.id, { ...pose, angle: normAngle(pose.angle + da) }));
        }
        return;
      }

      const listKey = selection.type === "marking" ? "markings" : "drawings";
      if (k === "Delete" || k === "Backspace") {
        e.preventDefault();
        if (listKey === "markings") commit({ ...d, markings: d.markings.filter((m) => m.id !== selection.id) });
        else commit({ ...d, drawings: d.drawings.filter((m) => m.id !== selection.id) });
        setSelection(null);
      } else if (dir[k]) {
        e.preventDefault();
        const [dx, dy] = dir[k];
        const mv = <T extends { id: string; points: { x: number; y: number }[] }>(arr: T[]) =>
          arr.map((m) => (m.id === selection.id ? { ...m, points: m.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : m));
        if (listKey === "markings") commit({ ...d, markings: mv(d.markings) });
        else commit({ ...d, drawings: mv(d.drawings) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, selection, togglePlay, goTo, commit, docRef]);

  // ao trocar para uma ferramenta de desenho, solta marcações/desenhos selecionados
  const pickTool = useCallback((t: Tool) => {
    setTool(t);
    if (t !== "select") setSelection((s) => (s?.type === "actor" ? s : null));
  }, []);

  // seleção que deixou de existir (após desfazer, por exemplo)
  const validSelection: StageSelection =
    selection &&
    ((selection.type === "actor" && doc.actors.some((a) => a.id === selection.id)) ||
      (selection.type === "marking" && doc.markings.some((a) => a.id === selection.id)) ||
      (selection.type === "drawing" && doc.drawings.some((a) => a.id === selection.id)))
      ? selection
      : null;

  const issues = useMemo(() => analyze(doc), [doc]);

  /* ------------------------------ ações ------------------------------ */
  const slug = doc.name.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "palco";

  async function exportPng() {
    const svg = tab === "stage" ? stageSvg.current : trackSvg.current;
    if (!svg) return;
    try {
      const suffix = tab === "stage" ? `cena-${sceneIdx + 1}-quadro-${(frameIdx ?? Math.round(t)) + 1}` : "pista";
      await svgToPng(svg, `${slug}-${suffix}.png`, 6);
    } catch {
      addToast("Não foi possível gerar o PNG.");
    }
  }

  function exportJson() {
    download(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }), `${slug}.mapa-de-palco.json`);
  }

  const fileInput = useRef<HTMLInputElement>(null);
  async function importJson(file: File) {
    try {
      const d = sanitizeDoc(JSON.parse(await file.text()));
      if (!d) throw new Error();
      library.create(d);
      addToast(`Apresentação “${d.name}” aberta.`);
    } catch {
      addToast("Arquivo inválido: não parece um Mapa de palco.");
    }
  }

  function importArena() {
    try {
      const lib = arenaLibrary();
      lib.init();
      const items = lib
        .list()
        .filter((it) => lib.load(it.id)?.boards.some((b) => b.tiles.some((tl) => tl.shape !== "empty")));
      if (!items.length) {
        addToast("Nenhum percurso salvo no Criador de Arenas deste navegador.");
        return;
      }
      if (items.length === 1) return takeArena(items[0].id);
      setArenaPick(items);
    } catch {
      addToast("Não foi possível ler o Criador de Arenas.");
    }
  }

  function takeArena(id: string) {
    const p = arenaLibrary().load(id);
    setArenaPick(null);
    if (!p) return;
    commit({ ...docRef.current, track: p, trackVisible: true });
    addToast(`Percurso “${p.name}” importado do Criador de Arenas.`);
  }

  function startRehearsal() {
    setSelection(null);
    setPlayAll(true);
    setLoop(false);
    setTab("stage");
    setHead({ scene: 0, t: 0 });
    setRehearsing(true);
  }

  async function clearTrack() {
    if (!(await confirm({ title: "Apagar a pista?", message: "Todas as linhas do seguidor de linha somem. Dá para desfazer com Ctrl+Z.", confirmLabel: "Apagar pista" }))) return;
    commit({
      ...doc,
      track: { ...doc.track, boards: doc.track.boards.map((b) => ({ ...b, tiles: b.tiles.map(() => emptyTile()) })) },
    });
  }

  function loadSample() {
    commit(sampleDoc());
    goTo(0, 0);
    setSelection(null);
    addToast("Exemplo carregado — repare na colisão marcada na cena 2.");
  }

  async function clearAll() {
    if (
      !(await confirm({
        title: "Limpar todo o mapa de palco?",
        message: "Marcações, desenhos, pista, elenco e cenas voltam ao começo. Dá para desfazer com Ctrl+Z.",
        confirmLabel: "Limpar tudo",
      }))
    )
      return;
    commit({ ...defaultDoc(), name: doc.name });
    goTo(0, 0);
    setSelection(null);
    addToast("Mapa de palco limpo.");
  }

  return (
    <ToolScope className="mx-auto flex w-full flex-col gap-4 bg-transparent px-4">
      {dialog}
      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        library={library}
        noun={{ one: "apresentação", many: "apresentações", gender: "a" }}
        icon={<Theater />}
        onNew={() => library.create({ ...defaultDoc(), name: "Nova apresentação" })}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} groups={SHORTCUTS} />
      <ToolDialog open={!!arenaPick} onClose={() => setArenaPick(null)} title="Importar percurso" description="Escolha uma arena salva no Criador de Arenas deste navegador. A sala de resgate fica de fora.">
        {arenaPick && arenaPick.length ? (
          <div className="-mx-1 flex flex-col gap-0.5">
            {arenaPick.map((it) => (
              <ListItem key={it.id} leading={<MapIcon />} title={it.name} onClick={() => takeArena(it.id)} />
            ))}
          </div>
        ) : (
          <ToolEmpty title="Nenhuma arena" />
        )}
      </ToolDialog>
      {rehearsing && (
        <Rehearsal
          doc={doc}
          docRef={docRef}
          sceneIdx={sceneIdx}
          t={t}
          frameIdx={frameIdx}
          playing={playing}
          togglePlay={togglePlay}
          goTo={goTo}
          onClose={() => {
            setPlaying(false);
            setRehearsing(false);
          }}
        />
      )}
      <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <Toolbar label="Mapa de palco" className="gap-2 border-b-0 px-3 py-2">
          <ToolbarGroup className="gap-2">
            <ToolButton icon={<FolderOpen />} onClick={() => setLibraryOpen(true)} title="Minhas apresentações">
              Apresentações
            </ToolButton>
            <ToolInput
              aria-label="Nome da apresentação"
              icon={<Theater />}
              className="w-56"
              value={doc.name}
              placeholder="Nome da apresentação"
              onFocus={checkpoint}
              onChange={(e) => live({ ...doc, name: e.target.value })}
            />
            <Segmented
              label="Área"
              value={tab}
              onChange={setTab}
              options={[
                { value: "stage", label: "Palco e cenas" },
                { value: "track", label: "Seguidor de linha" },
              ]}
            />
          </ToolbarGroup>
          <ToolbarSpacer />
          <ToolbarGroup className="gap-1">
            <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
            <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
            <IconButton label="Atalhos de teclado (?)" icon={<Keyboard />} onClick={() => setShortcutsOpen(true)} />
            <ToolbarDivider />
            <ToolButton variant="secondary" icon={<Clapperboard />} onClick={startRehearsal} title="Ver a apresentação inteira em tela cheia, com relógio">
              Ensaiar
            </ToolButton>
            <ToolButton icon={<Sparkles />} onClick={loadSample}>
              Exemplo
            </ToolButton>
            <ToolButton icon={<Upload />} onClick={() => fileInput.current?.click()} title="Abrir arquivo .json">
              Abrir
            </ToolButton>
            <ToolButton icon={<FileJson />} onClick={exportJson} title="Salvar arquivo .json para compartilhar com a equipe">
              Salvar .json
            </ToolButton>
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
            <ToolButton variant="danger" icon={<Eraser />} onClick={clearAll}>
              Limpar tudo
            </ToolButton>
            <ToolButton variant="primary" icon={<Download />} onClick={exportPng}>
              PNG ({tab === "stage" ? `quadro ${(frameIdx ?? Math.round(t)) + 1}` : "pista"})
            </ToolButton>
          </ToolbarGroup>
        </Toolbar>
      </div>

      {tab === "stage" ? (
        <div className="grid items-start gap-4 xl:grid-cols-[250px_1fr] 2xl:grid-cols-[250px_1fr_330px]">
          <div className="xl:sticky xl:top-4">
            <ToolsPanel
              doc={doc}
              commit={commit}
              live={live}
              checkpoint={checkpoint}
              tool={tool}
              setTool={pickTool}
              ink={ink}
              setInk={setInk}
              view={view}
              setView={setView}
            />
          </div>

          <main className="flex min-w-0 flex-col gap-3">
            <div className="overflow-auto rounded-lg border border-base-300 bg-base-100">
              <StageCanvas
                doc={doc}
                docRef={docRef}
                live={live}
                commit={commit}
                checkpoint={checkpoint}
                sceneIdx={sceneIdx}
                t={t}
                frameIdx={frameIdx}
                tool={tool}
                ink={ink}
                view={view}
                selection={validSelection}
                setSelection={setSelection}
                issues={issues}
                svgRef={stageSvg}
              />
              <StatusBar className="font-sans">
                <StatusItem label="cena">
                  {sceneIdx + 1}/{doc.scenes.length}
                </StatusItem>
                <StatusItem label="quadro">
                  {frameIdx !== null ? `${frameIdx + 1}/${scene.frames.length}` : `${(t + 1).toFixed(1)}/${scene.frames.length}`}
                </StatusItem>
                <StatusItem label="tempo">
                  {fmtClock(showElapsed(doc, sceneIdx, t))} de {fmtClock(showDuration(doc))}
                </StatusItem>
                <StatusItem label="em cena">{Object.keys(scene.frames[Math.min(scene.frames.length - 1, Math.round(t))].poses).length}</StatusItem>
                <StatusItem label="ferramenta">{TOOL_LABEL[tool]}</StatusItem>
                {issues.filter((i) => i.level === "error").length > 0 && (
                  <StatusItem tone="error">{issues.filter((i) => i.level === "error").length} erro(s)</StatusItem>
                )}
                <span className="ml-auto text-base-content/45">? atalhos</span>
              </StatusBar>
              {frameIdx !== null && scene.frames[frameIdx].note && (
                <div className="flex items-center gap-2 border-t border-base-300 px-4 py-2 text-[13px]">
                  <ToolBadge tone="info">Quadro {frameIdx + 1}</ToolBadge>
                  {scene.frames[frameIdx].note}
                </div>
              )}
            </div>
            <Timeline
              doc={doc}
              commit={commit}
              live={live}
              checkpoint={checkpoint}
              sceneIdx={sceneIdx}
              goTo={goTo}
              t={t}
              frameIdx={frameIdx}
              playing={playing}
              togglePlay={togglePlay}
              playAll={playAll}
              setPlayAll={setPlayAll}
              loop={loop}
              setLoop={setLoop}
              issues={issues}
            />
          </main>

          <div className="xl:col-span-2 2xl:col-span-1">
            <SidePanel
              doc={doc}
              commit={commit}
              live={live}
              checkpoint={checkpoint}
              sceneIdx={sceneIdx}
              frameIdx={frameIdx}
              selection={validSelection}
              setSelection={setSelection}
              issues={issues}
              goTo={goTo}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <InlineAlert
            type="info"
            action={
              <div className="flex flex-wrap gap-1.5">
                <ToolButton icon={<Import />} onClick={importArena}>
                  Importar do Criador de Arenas
                </ToolButton>
                <ToolButton variant="danger" icon={<Eraser />} onClick={clearTrack}>
                  Limpar pista
                </ToolButton>
              </div>
            }
          >
            Monte aqui as linhas que os robôs seguidores vão percorrer. Cada quadrícula tem 30 cm e cada peça 3×3 tem 90 cm, o mesmo
            tamanho dos painéis de MDF do palco. Só o que estiver dentro da área azul (o palco) aparece na aba <b>Palco e cenas</b>.
          </InlineAlert>
          <PathEditor
            project={doc.track}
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
            area={{ w: doc.stage.width, h: doc.stage.depth, label: `palco ${doc.stage.width} × ${doc.stage.depth} cm` }}
          />
        </div>
      )}
    </ToolScope>
  );
}
