"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AArrowDown, AArrowUp, AlignStartVertical, ArrowLeft, Bot, Box, Cable, CircleHelp, ClipboardList, Code2, Columns2, Copy, Download, Flag, FolderOpen, Map as MapIcon, Maximize, Minimize, MoreHorizontal, PanelBottomClose, PanelBottomOpen, PanelLeft, Pause, Play, Puzzle, Redo2, RotateCcw, Search, Shuffle, SlidersHorizontal, StepForward, Undo2, Upload, Video } from "lucide-react";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolDialog, ToolEmpty, ToolMenu, ToolScope, ToolSwitch, ToolTabs, useToolConfirm, type ToolMenuItem } from "@robostage/stageui";
import { ThemeController } from "@/components/providers/ThemeController";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSelectBox, ToolSpinner, toolButton } from "@/components/kit";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { checkpointIndexes, MAX_CHECKPOINTS, tileKey, withCheckpoints } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { shuffleArena } from "@/features/quickbrick/arena-builder/lib/variation";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import type { LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { SENSOR_LABEL, type RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { loadRobot } from "@/features/quickbrick/shared/lib/robot-core/library";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { programmed, sketch } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import RoomBar from "@/features/quickbrick/room/components/RoomBar";
import { fetchRoom, useRoom } from "@/features/quickbrick/room/hooks/useRoom";
import { roomIdFrom, type RoomProgram, type RoomState } from "@/features/quickbrick/room/lib/room";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import type { SimDoc, SimParcel } from "@/features/quickdoc/lib/open";
import { useFullscreen, useMedia } from "../hooks/useFullscreen";
import { useBatch, useSim, useSimulation } from "../hooks/useSimulation";
import { library, openArena, programKey, ROOM } from "../lib/arenas";
import { EMPTY_CPP, EXAMPLES } from "../lib/examples";
import { blocksToCpp, type WorkspaceJson } from "../lib/lang/blocks";
import { compile, MAX_SOURCE, type CompileError } from "../lib/lang/compiler";
import { taskNames } from "../lib/notes";
import { FONT_SIZES, INFO, SPLIT, readState, writeState, type Layout, type Mode, type SavedProgram, type SimState } from "../lib/programs";
import { addRound, readRounds } from "../lib/rounds";
import { STAGES, type Stage } from "../lib/sim/referee";
import { seeded } from "../lib/sim/rng";
import { cannotRun } from "../lib/sim/runner";
import type { BlockEditorHandle } from "./BlockEditor";
import type { CodeEditorHandle } from "./CodeEditor";
import { BatchPanel, clock, HelpPanel, MessagesPanel, ResultPanel, SensorsPanel, TasksPanel, tileName } from "./Panels";
import SendDialog from "./SendDialog";
import SimMap2D from "./SimMap2D";
import type { Camera } from "./SimView3D";
import Splitter from "./Splitter";
import TrackDialog from "./TrackDialog";

const wait = (label: string) => {
  const Loading = () => (
    <div className="grid size-full min-h-40 place-items-center">
      <ToolSpinner size="md" aria-label={label} />
    </div>
  );
  return Loading;
};
const BlockEditor = dynamic(() => import("./BlockEditor"), { ssr: false, loading: wait("Carregando os blocos") });
const CodeEditor = dynamic(() => import("./CodeEditor"), { ssr: false, loading: wait("Carregando o editor") });
const SimView3D = dynamic(() => import("./SimView3D"), { ssr: false, loading: wait("Carregando o 3D") });

const SPEEDS = ["0.25", "1", "2", "5", "20"] as const;
type Speed = (typeof SPEEDS)[number];
/** espera a pessoa parar de digitar antes de conferir o programa, ms */
const CHECK_DELAY = 700;
type Tab = "result" | "batch" | "tasks" | "sensors" | "messages";
type Open = "track" | "robot" | "round" | "help" | "cpp" | "send" | null;
/** rodadas do teste de repetição */
const BATCH = 10;
const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
const EMPTY_BLOCKS: WorkspaceJson = { blocks: { blocks: [{ type: "obr_sempre", id: "inicio", x: 24, y: 24 } as never] } };

/** programas da sala no formato da tela */
const roomPrograms = (p: RoomProgram): SimState["programs"] => {
  const one = (cpp: string | null, blocks: object | null): SavedProgram => ({ ...(cpp === null ? {} : { cpp }), ...(blocks ? { blocks: blocks as WorkspaceJson } : {}) });
  return { [ROOM]: one(p.cpp, p.blocks), [programKey(ROOM, 1)]: one(p.cpp2, p.blocks2) };
};

const CONDITIONS = { ideal: "Ideal", noise: "Com ruído", real: "Arena real" } as const;
type Conditions = keyof typeof CONDITIONS;
/** abaixo disso cabe um painel por vez */
const NARROW = "(max-width: 1023px)";
const PHONE = "(max-width: 767px)";

export default function Simulador() {
  const [boot, setBoot] = useState<{ state: SimState; robot: RobotSpec; room?: RoomState } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const state = readState();
      const query = new URLSearchParams(window.location.search);
      const roomId = roomIdFrom(window.location.search);
      if (roomId) {
        try {
          const room = await fetchRoom(roomId);
          const p = room.data.program;
          const next = { ...state, arena: ROOM, robot: null, checkpoints: {}, variation: null, programs: p ? roomPrograms(p) : {}, mode: p?.mode ?? "blocks" };
          if (alive) setBoot({ state: next, robot: room.data.robot ?? robotTemplate("tpl-resgate")!, room });
        } catch (e) {
          if (alive) setFailed(e instanceof Error ? e.message : "Não foi possível abrir a sala.");
        }
        return;
      }
      const asked = query.get("arena");
      // vindo do Criador de Robôs: abre já com o robô que a pessoa montou
      const mine = query.get("robot");
      if (mine && (robotTemplate(mine) || (await loadRobot(mine).catch(() => null)))) state.robot = mine;
      if (asked && openArena(asked)) Object.assign(state, { arena: asked, ...(asked === state.arena ? {} : { variation: null }) });
      if (!openArena(state.arena)) state.arena = "ex:iniciante";
      const id = state.robot ?? openArena(state.arena)!.start?.robotId ?? "tpl-resgate";
      const robot = robotTemplate(id) ?? (await loadRobot(id).catch(() => null)) ?? robotTemplate("tpl-resgate")!;
      if (alive) setBoot({ state, robot });
    })();
    return () => {
      alive = false;
    };
  }, []);
  if (failed)
    return (
      <ToolEmpty
        className="m-auto bg-base-100"
        title="A sala não abriu"
        description={failed}
        action={
          <Link className={toolButton({ variant: "primary" })} href="/dashboard/quickbrick/salas">
            Ver as salas
          </Link>
        }
      />
    );
  return boot ? <Workbench {...boot} /> : <div className="grid h-full place-items-center">{wait("Abrindo o simulador")()}</div>;
}

function Workbench({ state: initial, robot: firstRobot, room: firstRoom = null }: { state: SimState; robot: RobotSpec; room?: RoomState | null }) {
  const [state, setState] = useState(initial);
  const [robot, setRobot] = useState(firstRobot);
  const [speed, setSpeed] = useState<Speed>("1");
  /** um painel por vez: programa ou pista */
  const narrow = useMedia(NARROW);
  const phone = useMedia(PHONE);
  const [pane, setPane] = useState<"program" | "arena">("program");
  const full = useFullscreen();
  const [view, setView] = useState<"3d" | "2d" | null>(null);
  const [camera, setCamera] = useState<Camera>("arena");
  const [beams, setBeams] = useState(false);
  const [tab, setTab] = useState<Tab>("result");
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const cppOpen = open === "cpp";
  const [sending, setSending] = useState<SimDoc>("round");
  /** no celular a paleta começa fechada, sem mexer na escolha feita no computador */
  const [smallPalette, setSmallPalette] = useState(false);
  /** escolhendo os checkpoints no mapa */
  const [choosing, setChoosing] = useState(false);
  /** erros da última vez que tentou rodar; os de digitação só aparecem no texto */
  const [errors, setErrors] = useState<CompileError[]>([]);
  const [typing, setTyping] = useState<CompileError[]>([]);
  /** muda quando o editor de blocos precisa recarregar o conteúdo */
  const [load, setLoad] = useState(0);
  /** placa cujo programa está no editor */
  const [slot, setSlot] = useState<0 | 1>(0);
  const [roomArena, setRoomArena] = useState<Project | null>(() => (firstRoom ? (firstRoom.data.arena ?? EXAMPLES[0].arena()) : null));
  const [mine, setMine] = useState<LibraryItem[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const editor = useRef<CodeEditorHandle>(null);
  const blockEditor = useRef<BlockEditorHandle>(null);
  const sim = useSimulation();
  const { batch, start: startBatch, clear: clearBatch } = useBatch();
  const { store, status } = sim;
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const shown = choosing ? "2d" : (view ?? (phone ? "2d" : "3d"));
  const layout: Layout = narrow ? pane : state.layout;

  const { arena: drawn, example, start } = useMemo(() => (roomArena ? { arena: roomArena, example: null, start: null } : (openArena(state.arena) ?? openArena("ex:iniciante")!)), [state.arena, roomArena]);
  const { variation } = state;
  const original = useMemo(() => (variation && !roomArena ? shuffleArena(drawn, seeded(variation)) : drawn), [drawn, variation, roomArena]);
  // sem escolha aqui, valem os checkpoints que a arena já traz
  const chosen = state.checkpoints[state.arena];
  const arena = useMemo(() => (chosen === undefined ? original : withCheckpoints(original, chosen === "auto" ? null : chosen)), [original, chosen]);
  const manual = arena.checkpoints === "manual";
  const marks = useMemo(() => {
    const { ride } = arenaToStage(arena);
    return ride ? checkpointIndexes(arena, ride).map((i) => tileKey(ride.tiles[i].at)) : [];
  }, [arena]);

  const two = programmed(robot).length > 1;
  // robô trocado por um de uma placa só: o editor volta para a primeira
  const board = two ? slot : 0;
  const key = programKey(state.arena, board);
  const saved: SavedProgram = state.programs[key] ?? {};
  // o programa que vem com a arena é o da primeira placa
  const given = board ? null : start;
  const cpp = saved.cpp ?? given?.cpp ?? EMPTY_CPP;
  const blocks = saved.blocks ?? given?.blocks ?? EMPTY_BLOCKS;
  const fromBlocks = useMemo(() => (state.mode === "blocks" || cppOpen ? blocksToCpp(blocks) : null), [state.mode, blocks, cppOpen]);
  const why = useMemo(() => cannotRun(arena, robot), [arena, robot]);

  useEffect(() => {
    // o que é da sala não fica entre os programas deste navegador
    if (firstRoom) return;
    const id = setTimeout(() => writeState(state), 300);
    return () => clearTimeout(id);
  }, [state, firstRoom]);
  useEffect(() => {
    const read = () => {
      try {
        setMine(library().list());
      } catch {
        setMine([]);
      }
    };
    read();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, []);
  // confere o C++ enquanto a pessoa escreve, sem interromper
  useEffect(() => {
    if (state.mode !== "cpp") return;
    const id = setTimeout(() => {
      const r = compile(cpp);
      setTyping(r.ok ? [] : r.errors);
    }, CHECK_DELAY);
    return () => clearTimeout(id);
  }, [cpp, state.mode]);
  /** mudou algo que a simulação carregou: volta ao começo */
  const { stop } = sim;
  const reset = useCallback(() => {
    stop();
    clearBatch();
    setErrors([]);
  }, [stop, clearBatch]);

  /* -------------------------------- sala -------------------------------- */
  const room = useRoom(firstRoom?.id ?? null, firstRoom, (data) => {
    if (data.robot) setRobot(data.robot);
    if (data.arena) setRoomArena(data.arena);
    if (data.program) {
      const p = data.program;
      setState((s) => ({ ...s, mode: p.mode, programs: roomPrograms(p) }));
      setLoad((n) => n + 1);
    }
    reset();
  });
  /** programa e arena da sala: só mexe quem está no lugar */
  const locked = !!room && !room.mine("program");
  const arenaLocked = !!room && !room.mine("arena");
  const push = room?.push;
  const holdsProgram = !!room && !locked;
  const holdsArena = !!room && !arenaLocked;
  const { programs, mode } = state;
  useEffect(() => {
    if (!holdsProgram || !push) return;
    const [a, b] = [programs[ROOM], programs[programKey(ROOM, 1)]];
    push("program", { mode, cpp: a?.cpp ?? null, cpp2: b?.cpp ?? null, blocks: a?.blocks ?? null, blocks2: b?.blocks ?? null });
  }, [holdsProgram, push, programs, mode]);
  useEffect(() => {
    if (holdsArena && roomArena) push?.("arena", roomArena);
  }, [holdsArena, push, roomArena]);

  const patch = (q: Partial<SimState>) => setState((s) => ({ ...s, ...q }));
  const patchProgram = (q: SavedProgram) => setState((s) => ({ ...s, programs: { ...s.programs, [key]: { ...s.programs[key], ...q } } }));
  const editing = (q: SavedProgram) => {
    if (locked) return;
    patchProgram(q);
    if (status !== "idle" || batch) reset();
    else if (errors.length) setErrors([]);
  };

  /* ---------------------------- checkpoints ---------------------------- */
  const setCheckpoints = (list: string[] | "auto") => {
    if (arenaLocked) return;
    if (room) setRoomArena((a) => a && withCheckpoints(a, list === "auto" ? null : list));
    else setState((s) => ({ ...s, checkpoints: { ...s.checkpoints, [s.arena]: list } }));
    if (status !== "idle") reset();
  };
  function pickCheckpoint(key: string) {
    if (marks.includes(key)) return setCheckpoints(marks.filter((k) => k !== key));
    if (marks.length >= MAX_CHECKPOINTS) return addToast(`São no máximo ${MAX_CHECKPOINTS} checkpoints por arena. Desmarque um para trocar.`, "error");
    setCheckpoints([...marks, key]);
  }

  /* ------------------------------ execução ------------------------------ */
  /** confere o programa; mostra os erros e devolve `null` se não der para rodar */
  function build() {
    if (why) return null;
    const built = [0, ...(two ? [1] : [])].map((i) => {
      const own = state.programs[programKey(state.arena, i as 0 | 1)] ?? {};
      // segunda placa sem programa neste modo: fica parada
      if (i && !(state.mode === "blocks" ? own.blocks : own.cpp)) return null;
      const from = i ? null : start;
      const b = state.mode === "blocks" ? blocksToCpp(own.blocks ?? from?.blocks ?? EMPTY_BLOCKS) : null;
      return b?.errors.length ? { ok: false as const, errors: b.errors } : compile(b?.source ?? own.cpp ?? from?.cpp ?? EMPTY_CPP);
    });
    const bad = built.findIndex((x) => x && !x.ok);
    const wrong = built[bad];
    if (wrong && !wrong.ok) {
      const list = wrong.errors;
      setErrors(list);
      if (bad !== board) setSlot(bad as 0 | 1);
      else if (state.mode === "cpp" && list[0]) editor.current?.goTo(list[0].line, list[0].col);
      // o erro está no programa: não adianta ele ficar escondido
      if (narrow) setPane("program");
      else if (layout === "arena") patch({ layout: "split" });
      return null;
    }
    setErrors([]);
    setChoosing(false);
    const [first, other] = built.map((x) => (x?.ok ? x.program : null));
    return first && { arena, robot, program: first, program2: other ?? null, stage: state.stage };
  }
  /** `seed`: repete uma rodada da Arena real */
  function prepare(seed?: number): boolean {
    const base = build();
    if (!base) return false;
    const real = seed !== undefined || state.real;
    // sem Arena real, a mesma semente sempre: o mesmo programa dá o mesmo resultado
    sim.load({ ...base, noise: real || state.noise ? 1 : 0, real, seed: seed ?? (real ? newSeed() : 20260) });
    return true;
  }
  function testMany() {
    const base = build();
    if (base) startBatch({ ...base, noise: 1, real: true, seed: 0 }, Array.from({ length: BATCH }, newSeed));
  }
  function watch(seed: number) {
    if (!prepare(seed)) return;
    setTab("result");
    sim.run(Number(speed));
  }
  const fresh = status === "idle" || status === "ended" || status === "crashed";
  function play() {
    if (status === "running") return sim.pause();
    if (fresh && !prepare()) return;
    if (narrow) setPane("arena");
    sim.run(Number(speed));
  }
  function step() {
    if (fresh && !prepare()) return;
    sim.step();
  }

  // uma linha por tarefa da placa que está no editor; acima de 2× muda rápido demais para ajudar
  const running = useSim(store, (q) => (q.frame?.tasks ?? []).filter((t) => t.board === board).map((t) => t.line).join(), status === "running" ? 80 : 0);
  const showLine = status === "paused" || (status === "running" && Number(speed) <= 2) || (status === "ended" && errors.length === 0);
  const lines = useMemo(() => (showLine && running ? running.split(",").map(Number).filter(Boolean) : []), [showLine, running]);
  const runningBlocks = useMemo(() => lines.flatMap((n) => fromBlocks?.blocks[n - 1] ?? []), [lines, fromBlocks]);
  const clash = useSim(store, (q) => !!q.frame?.clash);

  // a rodada acabou: o resultado aparece e fica guardado para o QuickDoc
  const [was, setWas] = useState(status);
  if (was !== status) {
    setWas(status);
    if (status === "ended") {
      setTab("result");
      if (!state.info) patch({ info: true });
    }
  }
  const conditions: Conditions = state.real ? "real" : state.noise ? "noise" : "ideal";
  const note = useRef(() => {});
  useEffect(() => {
    note.current = () => {
      const f = store.frame;
      if (!f?.end) return;
      addRound({ at: new Date().toISOString(), arena: arena.name, robot: robot.name, mode: state.mode, conditions: CONDITIONS[conditions], points: f.score.total, failures: f.failures.length, seconds: f.t, finished: f.end.reason === "finish", why: f.end.error?.message ?? f.failures[0]?.reason ?? null });
    };
  });
  useEffect(() => {
    if (status === "ended") note.current();
  }, [status]);
  // Ctrl + Enter roda e pausa de qualquer lugar, inclusive de dentro do editor
  const shortcut = useRef(() => {});
  useEffect(() => {
    shortcut.current = () => {
      if (!why && !document.querySelector("[role=dialog]")) play();
    };
  });
  useEffect(() => {
    const go = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopPropagation();
      shortcut.current();
    };
    window.addEventListener("keydown", go, true);
    return () => window.removeEventListener("keydown", go, true);
  }, []);

  /* ------------------------------ QuickDoc ------------------------------ */
  const code = state.mode === "blocks" ? (fromBlocks?.source ?? "") : cpp;
  function parcel(): SimParcel {
    const f = store.frame;
    return {
      robot,
      program: { robot: robot.name, blocks: state.mode === "blocks", code, tasks: taskNames(code), rounds: readRounds().filter((q) => q.arena === arena.name), ...(example ? { goal: example.goal } : {}) },
      round: f?.end ? { arena, nacional: state.stage === "nacional", seconds: f.t, points: f.score.total, finished: f.end.reason === "finish", victims: f.victims, failures: f.failures.map((x) => ({ where: tileName(x, arena), reason: x.reason })) } : null,
    };
  }
  const send = (kind: SimDoc) => {
    setSending(kind);
    setOpen("send");
  };

  /* ------------------------------ arquivos ------------------------------ */
  function changeArena(key: string) {
    const next = openArena(key);
    if (!next || arenaLocked) return;
    reset();
    setChoosing(false);
    if (room) return setRoomArena(next.arena);
    patch({ arena: key, variation: null });
    setLoad((n) => n + 1);
    if (next.start) {
      setRobot(robotTemplate(next.start.robotId)!);
      patch({ robot: next.start.robotId });
    }
  }
  /** treino: os elementos trocam de ladrilho, e o caminho e os pontos ficam iguais */
  function vary(on: boolean) {
    if (arenaLocked) return;
    const next = on ? newSeed() : null;
    reset();
    setChoosing(false);
    if (room) setRoomArena((a) => a && shuffleArena(a, seeded(newSeed())));
    else patch({ variation: next });
    addToast(on ? "Elementos em outros lugares. O caminho e os pontos são os mesmos." : "Elementos no lugar original.");
  }
  function save() {
    const name = slugify(arena.name, "programa");
    if (state.mode === "cpp") download(new Blob([cpp], { type: "text/x-c++src" }), `${name}.cpp`);
    else download(new Blob([JSON.stringify({ format: "robostage.blocos", version: 1, blocks }, null, 2)], { type: "application/json" }), `${name}.blocos.json`);
  }
  async function openFile(f: File) {
    if (locked) return addToast("Para mexer no programa da sala, toque em “Editar” na barra da sala.", "error");
    if (f.size > MAX_SOURCE * 5) return addToast("Arquivo grande demais para o simulador.", "error");
    const text = await f.text();
    if (!/\.json$/i.test(f.name)) {
      patch({ mode: "cpp" });
      return editing({ cpp: text.slice(0, MAX_SOURCE) });
    }
    try {
      const j = JSON.parse(text);
      if (j?.format !== "robostage.blocos" || !j.blocks) throw new Error();
      blocksToCpp(j.blocks);
      patch({ mode: "blocks" });
      editing({ blocks: j.blocks });
      setLoad((n) => n + 1);
    } catch {
      addToast("Arquivo inválido: não parece um programa de blocos do simulador.", "error");
    }
  }
  const withPins = useMemo(() => (robot.wiring.length && !board ? sketch(robot) : null), [robot, board]);
  async function startWithPins() {
    if (!withPins) return;
    if (saved.cpp && saved.cpp !== withPins && !(await confirm({ title: "Substituir seu C++?", message: "Já existe um programa em C++ para esta arena. Ele será trocado pelo programa com os pinos do robô.", confirmLabel: "Substituir" }))) return;
    editing({ cpp: withPins });
    patch({ mode: "cpp" });
  }
  async function restore() {
    const ok = await confirm({
      title: "Voltar ao programa inicial?",
      message: `O programa em ${state.mode === "cpp" ? "C++" : "blocos"} desta arena volta ao começo. Salve um arquivo antes se quiser guardar o que fez.`,
      confirmLabel: "Voltar ao inicial",
    });
    if (!ok) return;
    setState((s) => {
      const p = { ...s.programs[key] };
      delete p[s.mode];
      return { ...s, programs: { ...s.programs, [key]: p } };
    });
    reset();
    setLoad((n) => n + 1);
  }

  const source = fromBlocks?.source ?? "";
  /** bloco de onde veio o erro: o próprio, ou o que gerou a linha */
  const blockOf = (e: CompileError) => e.block ?? fromBlocks?.blocks[e.line - 1] ?? null;
  const size = FONT_SIZES.indexOf(state.fontSize as (typeof FONT_SIZES)[number]);
  const problems = errors.length ? errors : typing;
  const program = layout !== "arena";
  const track = layout !== "program";
  const both = program && track;
  const palette = narrow ? smallPalette : state.palette;
  const setPalette = (on: boolean) => (narrow ? setSmallPalette(on) : patch({ palette: on }));
  const bar = "flex min-h-11 shrink-0 items-center gap-1.5 border-b border-base-300 bg-base-100 px-2";
  const label = "text-xs font-semibold text-base-content/70";
  const title = room ? `Da sala: ${arena.name}` : arena.name;

  const transport = (
    <div role="group" aria-label="Rodada" className="flex shrink-0 items-center gap-1.5">
      <ToolButton variant="primary" size="md" className="min-w-28" icon={status === "running" ? <Pause /> : <Play />} disabled={!!why} onClick={play} title="Ctrl + Enter">
        {status === "running" ? "Pausar" : status === "paused" ? "Continuar" : status === "ended" ? "De novo" : "Iniciar"}
      </ToolButton>
      <IconButton size="md" variant="outline" label="Passo: executa um comando por vez" icon={<StepForward />} disabled={!!why || status === "running"} onClick={step} />
      <IconButton size="md" variant="outline" label="Reiniciar" icon={<RotateCcw />} disabled={status === "idle"} onClick={reset} />
      <IconButton size="md" variant="outline" label="Declarar falha: o robô volta ao último checkpoint" icon={<Flag />} disabled={status !== "running"} onClick={sim.declareFailure} />
      <ToolSelectBox
        className="h-9 w-[4.5rem]"
        aria-label="Velocidade da simulação"
        title="Velocidade da simulação"
        value={speed}
        onChange={(e) => {
          setSpeed(e.target.value as Speed);
          sim.setSpeed(Number(e.target.value));
        }}
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {`${s.replace("0.25", "¼")}×`}
          </option>
        ))}
      </ToolSelectBox>
    </div>
  );
  const setup = `${STAGES[state.stage].label.split(" ")[0]}, ${CONDITIONS[conditions].toLowerCase()}`;
  const more: ToolMenuItem[] = [
    ...(phone
      ? [
          { label: `Robô: ${robot.name}`, icon: <Bot />, onSelect: () => setOpen("robot") },
          { label: `Regras: ${setup}`, icon: <SlidersHorizontal />, onSelect: () => setOpen("round") },
          { label: "Levar para o QuickDoc", icon: <ClipboardList />, onSelect: () => send("round") },
        ]
      : []),
    { label: "Ajuda e comandos", icon: <CircleHelp />, onSelect: () => setOpen("help") },
    ...(full.supported && narrow ? [{ label: full.on ? "Sair da tela cheia" : "Tela cheia", icon: full.on ? <Minimize /> : <Maximize />, onSelect: full.toggle }] : []),
    "divider",
    { label: "Criador de Arenas", icon: <Puzzle />, onSelect: () => window.open("/obr/quickbrick/criador-de-arenas", "_blank", "noopener") },
    { label: "Criador de Robôs", icon: <Bot />, onSelect: () => window.open("/obr/quickbrick/criador-de-robos", "_blank", "noopener") },
    { label: "QuickDoc", icon: <ClipboardList />, onSelect: () => window.open("/obr/docs/quickdoc", "_blank", "noopener") },
  ];

  return (
    <ToolScope className="flex h-full min-h-0 flex-col bg-base-200">
      {dialog}
      <input
        ref={file}
        type="file"
        accept=".cpp,.ino,.txt,.json"
        className="hidden"
        aria-label="Abrir programa"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void openFile(f);
          e.target.value = "";
        }}
      />

      {/* ------------------------------ barra única ------------------------------ */}
      <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-base-300 bg-base-100 px-2">
        <Link href="/obr" aria-label="Voltar para a OBR" title="Voltar para a OBR" className={toolButton({ variant: "ghost", size: "md", square: true })}>
          <ArrowLeft />
        </Link>
        <h1 className="stage-display mr-1 truncate text-lg max-2xl:sr-only">Simulador do Resgate</h1>
        <ToolButton size="md" className="min-w-0 shrink justify-start" icon={<MapIcon />} disabled={arenaLocked} title={`Trocar a pista: ${title}`} onClick={() => setOpen("track")}>
          <span className="max-w-44 truncate">{title}</span>
        </ToolButton>
        {!phone && (
          <>
            <ToolButton size="md" className="min-w-0 shrink justify-start" icon={<Bot />} title={`Robô: ${robot.name}`} onClick={() => setOpen("robot")}>
              <span className="max-w-36 truncate max-lg:sr-only">{robot.name}</span>
            </ToolButton>
            <ToolButton size="md" icon={<SlidersHorizontal />} title="Etapa, condições e checkpoints" onClick={() => setOpen("round")}>
              <span className="max-xl:sr-only">{setup}</span>
            </ToolButton>
          </>
        )}
        <span className="flex-1" />
        {!narrow && transport}
        <span className="flex-1" />
        {narrow ? (
          <Segmented<"program" | "arena">
            label="Painel à vista"
            value={pane}
            onChange={setPane}
            options={[
              { value: "program", label: phone ? undefined : "Programa", icon: <Code2 />, title: "Programa" },
              { value: "arena", label: phone ? undefined : "Pista", icon: <Box />, title: "Pista" },
            ]}
          />
        ) : (
          <Segmented<Layout>
            label="Disposição da tela"
            value={state.layout}
            onChange={(next) => patch({ layout: next })}
            options={[
              { value: "program", icon: <Code2 />, title: "Só o programa" },
              { value: "split", icon: <Columns2 />, title: "Programa e pista" },
              { value: "arena", icon: <Box />, title: "Só a pista" },
            ]}
          />
        )}
        {!phone && (
          <ToolButton size="md" icon={<ClipboardList />} title="Levar programa, rodada ou robô para o QuickDoc" onClick={() => send("round")}>
            <span className="max-xl:sr-only">QuickDoc</span>
          </ToolButton>
        )}
        {!phone && <ThemeController className="size-9" />}
        <ToolMenu label={<MoreHorizontal className="size-4" />} title="Mais opções" align="end" className="[&>button]:h-9 [&>button>svg:last-child]:hidden" items={more} />
        {full.supported && !narrow && <IconButton size="md" variant="outline" label={full.on ? "Sair da tela cheia (Esc)" : "Tela cheia"} icon={full.on ? <Minimize /> : <Maximize />} active={full.on} onClick={full.toggle} />}
      </header>

      {room && (
        <div className="shrink-0 px-2 pt-2">
          <RoomBar room={room} parts={["program", "arena"]} other={{ href: `/obr/quickbrick/criador-de-robos?sala=${room.id}`, label: "Ver o robô" }} />
        </div>
      )}
      {why && (
        <InlineAlert type="warning" className="mx-2 mt-2 shrink-0">
          {why}
        </InlineAlert>
      )}
      {sim.crash && (
        <InlineAlert type="error" className="mx-2 mt-2 shrink-0">
          {sim.crash}
        </InlineAlert>
      )}

      <div className="relative grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]" style={{ gridTemplateColumns: both ? `minmax(0,${state.split}fr) auto minmax(0,${100 - state.split}fr)` : "minmax(0,1fr)" }}>
        {/* ------------------------------ programa ------------------------------ */}
        {program && (
          <section aria-label="Programa" className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-base-100">
            <div className={`${bar} overflow-x-auto no-scrollbar max-lg:[&>*]:shrink-0 lg:overflow-visible`}>
              {two && (
                <Segmented<"0" | "1">
                  label="Programa de qual placa"
                  value={board ? "1" : "0"}
                  onChange={(v) => {
                    setSlot(Number(v) as 0 | 1);
                    setErrors([]);
                  }}
                  options={[
                    { value: "0", label: "Placa 1" },
                    { value: "1", label: "Placa 2" },
                  ]}
                />
              )}
              <Segmented<Mode>
                label="Jeito de programar"
                value={state.mode}
                onChange={(m) => {
                  if (locked) return;
                  patch({ mode: m });
                  reset();
                }}
                options={[
                  { value: "blocks", label: "Blocos", icon: <Puzzle /> },
                  { value: "cpp", label: "C++", icon: <Code2 /> },
                ]}
              />
              {state.mode === "blocks" && !locked && <IconButton label={palette ? "Fechar os blocos disponíveis" : "Mostrar os blocos disponíveis"} icon={<PanelLeft />} active={palette} onClick={() => setPalette(!palette)} />}
              <span className="flex-1" />
              {state.mode === "cpp" && !locked && (
                <div className="flex items-center" role="group" aria-label="Editor">
                  <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={() => editor.current?.undo()} />
                  <IconButton label="Refazer (Ctrl+Y)" icon={<Redo2 />} onClick={() => editor.current?.redo()} />
                  <IconButton label="Buscar e trocar (Ctrl+F)" icon={<Search />} onClick={() => editor.current?.search()} />
                  <IconButton label="Diminuir a letra" icon={<AArrowDown />} disabled={size <= 0} onClick={() => patch({ fontSize: FONT_SIZES[size - 1] })} />
                  <IconButton label="Aumentar a letra" icon={<AArrowUp />} disabled={size >= FONT_SIZES.length - 1} onClick={() => patch({ fontSize: FONT_SIZES[size + 1] })} />
                </div>
              )}
              {state.mode === "blocks" && !locked && (
                <div className="flex items-center" role="group" aria-label="Editor">
                  <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={() => blockEditor.current?.undo()} />
                  <IconButton label="Refazer (Ctrl+Y)" icon={<Redo2 />} onClick={() => blockEditor.current?.redo()} />
                  <IconButton label="Organizar os blocos" icon={<AlignStartVertical />} onClick={() => blockEditor.current?.tidy()} />
                </div>
              )}
              <ToolMenu
                label={phone ? <FolderOpen className="size-4" /> : "Arquivo"}
                title="Arquivo"
                icon={phone ? undefined : <FolderOpen />}
                align="end"
                // no celular a barra rola para o lado, e o menu precisa sair dela
                className={narrow ? "[&>[role=menu]]:fixed [&>[role=menu]]:right-2 [&>[role=menu]]:top-26" : ""}
                items={[
                  ...(state.mode === "blocks" ? [{ label: "Ver em C++", icon: <Code2 />, onSelect: () => setOpen("cpp") }, "divider" as const] : []),
                  ...(locked ? [] : [{ label: "Abrir arquivo…", icon: <Upload />, onSelect: () => file.current?.click() }]),
                  { label: "Salvar arquivo", icon: <Download />, onSelect: save },
                  { label: "Guardar no Diário do programa", icon: <ClipboardList />, onSelect: () => send("diary") },
                  ...(withPins && !locked ? [{ label: "Começar com os pinos do robô", icon: <Cable />, onSelect: () => void startWithPins() }] : []),
                  ...(locked ? [] : ["divider" as const, { label: "Voltar ao inicial", icon: <RotateCcw />, danger: true, onSelect: () => void restore() }]),
                ]}
              />
            </div>
            <div className="min-h-0 flex-1">
              {state.mode === "blocks" ? (
                <BlockEditor
                  ref={blockEditor}
                  key={`${key}:${load}:${locked}`}
                  readOnly={locked}
                  initial={blocks}
                  onChange={(b) => editing({ blocks: b })}
                  running={runningBlocks}
                  wrong={(errors[0] && blockOf(errors[0])) || null}
                  palette={palette}
                  onPalette={setPalette}
                  closeWhenDragging={narrow}
                />
              ) : (
                <CodeEditor
                  ref={editor}
                  key={key}
                  readOnly={locked}
                  label="Programa em C++"
                  value={cpp}
                  onChange={(v) => editing({ cpp: v })}
                  errors={problems}
                  lines={lines}
                  fontSize={state.fontSize}
                  status={
                    problems.length ? (
                      <button type="button" className="font-semibold text-error underline-offset-2 hover:underline" onClick={() => editor.current?.goTo(problems[0].line, problems[0].col)}>
                        {problems.length === 1 ? "1 erro" : `${problems.length} erros`}
                      </button>
                    ) : (
                      "Sem erros"
                    )
                  }
                />
              )}
            </div>
            {errors.length > 0 && (
              <div role="alert" className="max-h-40 shrink-0 overflow-auto border-t border-error/40 bg-error/5 p-3 text-xs">
                <p className="mb-1 font-bold">{errors.length === 1 ? "Há um erro no programa" : `Há ${errors.length} erros no programa`}</p>
                <ul className="flex flex-col gap-1">
                  {errors.map((e, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        className="text-left underline-offset-2 hover:underline"
                        onClick={() => (state.mode === "cpp" ? editor.current?.goTo(e.line, e.col) : blockEditor.current?.goTo(blockOf(e) ?? ""))}
                      >
                        {state.mode === "cpp" && <b>{`Linha ${e.line}: `}</b>}
                        {e.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
        {both && <Splitter axis="x" value={state.split} {...SPLIT} onChange={(split) => patch({ split })} label="Largura do programa" />}

        {/* ------------------------------ pista ------------------------------ */}
        {track && (
          <section
            aria-label="Simulação"
            className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden"
            style={{ gridTemplateRows: state.info ? `minmax(0,${100 - state.infoSize}fr) auto minmax(0,${state.infoSize}fr)` : "minmax(0,1fr) auto" }}
          >
            <div className="relative min-h-0 bg-slate-900">
              {shown === "3d" ? (
                <SimView3D key={`${state.arena}:${variation}`} arena={arena} robot={robot} store={store} camera={camera} beams={beams} running={status === "running"} />
              ) : (
                <SimMap2D arena={arena} robot={robot} store={store} onPick={choosing ? pickCheckpoint : undefined} />
              )}
              <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start justify-between gap-1.5 [&>*]:pointer-events-auto">
                {choosing ? (
                  <div className="flex items-center gap-3 rounded-md border border-base-300 bg-base-100 py-1 pl-3 pr-1 shadow-sm">
                    <p className="text-xs">
                      <b>{`${marks.length} de ${MAX_CHECKPOINTS} checkpoints.`}</b> Toque nos ladrilhos tracejados para marcar ou desmarcar.
                    </p>
                    <ToolButton size="xs" variant="primary" onClick={() => setChoosing(false)}>
                      Pronto
                    </ToolButton>
                  </div>
                ) : (
                  <>
                    <Scoreboard store={store} stage={state.stage} />
                    <div className="flex items-center gap-1.5">
                      {shown === "3d" && (
                        <>
                          <Segmented<Camera>
                            label="Câmera"
                            className="bg-base-100 shadow-sm"
                            value={camera}
                            onChange={setCamera}
                            options={[
                              { value: "arena", icon: <Box />, title: "Câmera: pista inteira" },
                              { value: "robot", icon: <Video />, title: "Câmera: seguir o robô" },
                              { value: "top", icon: <MapIcon />, title: "Câmera: de cima" },
                            ]}
                          />
                          <ToolSwitch label="Feixes" className="h-8 gap-2 rounded-md border border-base-300 bg-base-100 px-2 text-xs shadow-sm max-sm:hidden" checked={beams} onChange={setBeams} />
                        </>
                      )}
                      <Segmented
                        label="Vista"
                        className="bg-base-100 shadow-sm"
                        value={shown}
                        onChange={setView}
                        options={[
                          { value: "3d", label: "3D" },
                          { value: "2d", label: "2D" },
                        ]}
                      />
                      {!arenaLocked && <IconButton variant="outline" className="shadow-sm" label="Mudar os elementos de lugar" icon={<Shuffle />} onClick={() => vary(true)} />}
                    </div>
                  </>
                )}
              </div>
              {clash && tab !== "tasks" && (
                <InlineAlert
                  type="warning"
                  className="absolute inset-x-2 bottom-2 bg-base-100 shadow-md"
                  action={
                    <ToolButton
                      size="xs"
                      onClick={() => {
                        setTab("tasks");
                        patch({ info: true });
                      }}
                    >
                      Ver tarefas
                    </ToolButton>
                  }
                >
                  Duas tarefas mandam nos motores ao mesmo tempo.
                </InlineAlert>
              )}
            </div>
            {state.info && <Splitter axis="y" value={100 - state.infoSize} min={100 - INFO.max} max={100 - INFO.min} onChange={(v) => patch({ infoSize: 100 - v })} label="Altura da pista" />}
            <div className="flex min-h-0 flex-col bg-base-100">
              <div className="flex shrink-0 items-center border-b border-base-300 pr-1">
                <ToolTabs<Tab>
                  label="Informações da rodada"
                  className="min-w-0 flex-1 overflow-x-auto border-0 px-3 no-scrollbar [&>button]:shrink-0"
                  // fechado, nenhuma aba está escolhida
                  value={state.info ? tab : ("" as Tab)}
                  onChange={(t) => {
                    setTab(t);
                    if (!state.info) patch({ info: true });
                  }}
                  tabs={[
                    { value: "result", label: "Resultado" },
                    { value: "tasks", label: "Tarefas" },
                    { value: "sensors", label: "Sensores" },
                    { value: "messages", label: "Mensagens" },
                    { value: "batch", label: "Repetir" },
                  ]}
                />
                <IconButton label={state.info ? "Fechar este painel" : "Abrir este painel"} icon={state.info ? <PanelBottomClose /> : <PanelBottomOpen />} onClick={() => patch({ info: !state.info })} />
              </div>
              {state.info && (
                <div className="min-h-0 flex-1 overflow-auto p-3">
                  {tab === "result" && <ResultPanel store={store} arena={arena} stage={state.stage} onSend={() => send("round")} />}
                  {tab === "batch" && <BatchPanel batch={batch} onRun={testMany} onWatch={watch} disabled={!!why} />}
                  {tab === "tasks" && <TasksPanel store={store} sourceOf={(line, b) => (b === board ? (code.split("\n")[line - 1]?.trim() ?? "") : "")} onLearn={() => setOpen("help")} />}
                  {tab === "sensors" && <SensorsPanel store={store} robot={robot} />}
                  {tab === "messages" && <MessagesPanel store={store} />}
                </div>
              )}
            </div>
          </section>
        )}

        {/* só o programa na tela: o robô continua à vista num quadro pequeno */}
        {!track && !narrow && status !== "idle" && (
          <div className="absolute bottom-14 right-4 z-10 flex w-80 flex-col overflow-hidden rounded-lg border border-base-300 bg-slate-300 shadow-lg">
            <button type="button" className="h-44 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" aria-label="Mostrar a pista ao lado do programa" title="Mostrar a pista ao lado do programa" onClick={() => patch({ layout: "split" })}>
              <SimMap2D arena={arena} robot={robot} store={store} />
            </button>
            <div className="flex h-9 border-t border-base-300 bg-base-100 [&>dl]:border-0 [&>dl]:shadow-none">
              <Scoreboard store={store} stage={state.stage} />
            </div>
          </div>
        )}
      </div>

      {narrow && <div className="flex shrink-0 justify-center border-t border-base-300 bg-base-100 px-2 py-1.5 pb-[max(.375rem,env(safe-area-inset-bottom))]">{transport}</div>}

      {/* ------------------------------ diálogos ------------------------------ */}
      <TrackDialog
        open={open === "track"}
        onClose={close}
        current={room ? "" : state.arena}
        mine={mine}
        varied={!room && !!variation}
        onPick={changeArena}
        onVary={(on) => {
          close();
          vary(on);
        }}
      />
      <ToolDialog open={open === "robot"} onClose={close} size="md" icon={<Bot />} title="Robô" description="Os números são os que o programa usa: linha(1) é o primeiro sensor de linha.">
        {room ? (
          <p className="font-semibold">{robot.name}</p>
        ) : (
          <RobotPicker
            value={robot}
            emptyLabel={null}
            label="Robô"
            onChange={(r) => {
              if (!r) return;
              setRobot(r);
              patch({ robot: r.id });
              reset();
            }}
          />
        )}
        <ul className="mb-3 mt-3 divide-y divide-base-300/60 border-t border-base-300/60">
          {robot.sensors.map((s) => {
            const fn = { line: "linha", color: "cor", distance: "distancia", touch: "toque" }[s.kind as string];
            const n = robot.sensors.filter((o) => o.kind === s.kind).indexOf(s) + 1;
            return (
              <li key={s.id} className="flex items-baseline gap-3 py-1.5">
                <code className="w-28 shrink-0 font-semibold">{fn ? `${fn}(${n})` : SENSOR_LABEL[s.kind].toLowerCase()}</code>
                <span className="min-w-0">{s.name || SENSOR_LABEL[s.kind]}</span>
              </li>
            );
          })}
        </ul>
      </ToolDialog>
      <ToolDialog open={open === "round"} onClose={close} size="md" icon={<SlidersHorizontal />} title="Regras da rodada">
        <div className="flex flex-col items-start gap-4 pb-3">
          <div className="flex flex-col items-start gap-1.5">
            <span className={label}>Etapa</span>
            <Segmented<Stage>
              label="Etapa"
              value={state.stage}
              onChange={(stage) => {
                patch({ stage });
                reset();
              }}
              options={(Object.keys(STAGES) as Stage[]).map((s) => ({ value: s, label: STAGES[s].label }))}
            />
            <p className="text-xs text-base-content/70">{STAGES[state.stage].note}</p>
          </div>
          <div className="flex flex-col items-start gap-1.5">
            <span className={label}>Condições</span>
            <Segmented<Conditions>
              label="Condições da rodada"
              value={conditions}
              onChange={(c) => {
                patch({ noise: c === "noise", real: c === "real" });
                reset();
              }}
              options={(Object.keys(CONDITIONS) as Conditions[]).map((c) => ({ value: c, label: CONDITIONS[c] }))}
            />
            <p className="text-xs text-base-content/70">
              {{ ideal: "Sensores perfeitos: o mesmo programa dá sempre o mesmo resultado.", noise: "Os sensores leem com pequenos erros.", real: "Largada, motores, luz e vítimas mudam um pouco a cada rodada, como num evento." }[conditions]}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5">
            <span className={label}>{`Checkpoints: ${marks.length} de ${MAX_CHECKPOINTS}`}</span>
            <Segmented<"auto" | "manual">
              label="Checkpoints"
              value={manual ? "manual" : "auto"}
              onChange={(m) => !arenaLocked && setCheckpoints(m === "auto" ? "auto" : marks)}
              options={[
                { value: "auto", label: "Automáticos" },
                { value: "manual", label: "Eu escolho" },
              ]}
            />
            {manual && !arenaLocked ? (
              <ToolButton
                size="xs"
                icon={<Flag />}
                onClick={() => {
                  setChoosing(true);
                  if (narrow) setPane("arena");
                  else if (!track) patch({ layout: "split" });
                  close();
                }}
              >
                Marcar no mapa
              </ToolButton>
            ) : (
              <p className="text-xs text-base-content/70">O simulador espalha os checkpoints pelo trajeto.</p>
            )}
          </div>
        </div>
      </ToolDialog>
      <ToolDialog open={open === "help"} onClose={close} size="lg" icon={<CircleHelp />} title="Ajuda e comandos">
        <div className="pb-3">{open === "help" && <HelpPanel />}</div>
      </ToolDialog>
      <SendDialog open={open === "send"} onClose={close} first={sending} arena={arena} parcel={parcel} />
      <ToolDialog
        open={cppOpen}
        onClose={close}
        title="Seus blocos em C++"
        description="É este texto que o simulador executa. Copie ou continue o programa daqui."
        size="lg"
        footer={
          <>
            <ToolButton
              icon={<Copy />}
              onClick={() =>
                navigator.clipboard.writeText(source).then(
                  () => addToast("C++ copiado."),
                  () => addToast("Não foi possível copiar. Selecione o texto e use Ctrl+C.", "error"),
                )
              }
            >
              Copiar
            </ToolButton>
            <ToolButton
              variant="primary"
              disabled={locked}
              onClick={async () => {
                if (saved.cpp && saved.cpp !== source && !(await confirm({ title: "Substituir seu C++?", message: "Já existe um programa em C++ para esta arena. Ele será trocado por este.", confirmLabel: "Substituir" }))) return;
                editing({ cpp: source });
                patch({ mode: "cpp" });
                close();
              }}
            >
              Continuar em C++
            </ToolButton>
          </>
        }
      >
        <div className="h-[50vh] overflow-hidden rounded-md border border-base-300">{cppOpen && <CodeEditor label="C++ gerado pelos blocos" value={source} errors={[]} lines={[]} readOnly />}</div>
      </ToolDialog>
    </ToolScope>
  );
}

/** tempo, pontos e falhas, sempre à vista */
function Scoreboard({ store, stage }: { store: ReturnType<typeof useSimulation>["store"]; stage: Stage }) {
  const time = useSim(store, (s) => Math.floor(s.frame?.t ?? 0));
  const points = useSim(store, (s) => s.frame?.score.total ?? 0);
  const failures = useSim(store, (s) => s.frame?.failures.length ?? 0);
  return (
    <dl className="flex h-8 items-center gap-3 rounded-md border border-base-300 bg-base-100 px-2.5 text-xs shadow-sm">
      {[
        ["Tempo", clock(time), `Rodada de ${clock(STAGES[stage].seconds)}`],
        ["Pontos", String(points), "Pontos até agora"],
        ["Falhas", String(failures), "Falhas de Progresso"],
      ].map(([name, value, title]) => (
        <div key={name} className="flex items-baseline gap-1.5" title={title}>
          <dt className="text-base-content/60">{name}</dt>
          <dd className="font-mono text-sm font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
