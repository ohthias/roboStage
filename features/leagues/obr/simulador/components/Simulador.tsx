"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AArrowDown, AArrowUp, AlignStartVertical, Box, Cable, Code2, Columns2, Copy, Download, Flag, FolderOpen, Map as MapIcon, Maximize2, Minimize2, Pause, Play, Puzzle, Redo2, RotateCcw, Search, StepForward, Undo2, Upload } from "lucide-react";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolDialog, ToolEmpty, ToolMenu, ToolScope, ToolSwitch, ToolTabs, useToolConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSelectBox, ToolSpinner, toolButton } from "@/components/kit";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { checkpointIndexes, MAX_CHECKPOINTS, tileKey, withCheckpoints } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { ARENA_LIBRARY } from "@/features/quickbrick/obr-resgate/lib/arena";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { loadRobot } from "@/features/quickbrick/shared/lib/robot-core/library";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { programmed, sketch } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import RoomBar from "@/features/quickbrick/room/components/RoomBar";
import { fetchRoom, useRoom } from "@/features/quickbrick/room/hooks/useRoom";
import { roomIdFrom, type RoomProgram, type RoomState } from "@/features/quickbrick/room/lib/room";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { useBatch, useSim, useSimulation } from "../hooks/useSimulation";
import { EMPTY_CPP, EXAMPLES } from "../lib/examples";
import { blocksToCpp, type WorkspaceJson } from "../lib/lang/blocks";
import { compile, MAX_SOURCE, type CompileError } from "../lib/lang/compiler";
import { FONT_SIZES, readState, writeState, type Layout, type Mode, type SavedProgram, type SimState } from "../lib/programs";
import { STAGES, type Stage } from "../lib/sim/referee";
import { cannotRun } from "../lib/sim/runner";
import type { BlockEditorHandle } from "./BlockEditor";
import type { CodeEditorHandle } from "./CodeEditor";
import { BatchPanel, clock, HelpPanel, MessagesPanel, ResultPanel, SensorsPanel } from "./Panels";
import SimMap2D from "./SimMap2D";
import type { Camera } from "./SimView3D";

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
type Tab = "result" | "batch" | "sensors" | "messages" | "help";
/** rodadas do teste de repetição */
const BATCH = 10;
const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
const EMPTY_BLOCKS: WorkspaceJson = { blocks: { blocks: [{ type: "obr_sempre", id: "inicio", x: 24, y: 24 } as never] } };

/** arena da sala: vem do servidor, não da biblioteca deste navegador */
const ROOM = "my:sala";
/** chave do programa da segunda placa */
const second = (arena: string) => `${arena}#2`;
/** programas da sala no formato da tela */
const roomPrograms = (p: RoomProgram): SimState["programs"] => {
  const one = (cpp: string | null, blocks: object | null): SavedProgram => ({ ...(cpp === null ? {} : { cpp }), ...(blocks ? { blocks: blocks as WorkspaceJson } : {}) });
  return { [ROOM]: one(p.cpp, p.blocks), [second(ROOM)]: one(p.cpp2, p.blocks2) };
};

const library = () => createLibrary<Project>(window.localStorage, ARENA_LIBRARY);
/** arena escolhida e o programa que vem com ela */
function openArena(key: string): { arena: Project; example: (typeof EXAMPLES)[number] | null } | null {
  if (key.startsWith("ex:")) {
    const example = EXAMPLES.find((e) => e.id === key.slice(3));
    return example ? { arena: example.arena(), example } : null;
  }
  try {
    const arena = library().load(key.slice(3));
    return arena ? { arena, example: null } : null;
  } catch {
    return null;
  }
}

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
          const next = { ...state, arena: ROOM, robot: null, checkpoints: {}, programs: p ? roomPrograms(p) : {}, mode: p?.mode ?? "blocks" };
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
      if (asked && openArena(asked)) state.arena = asked;
      if (!openArena(state.arena)) state.arena = "ex:iniciante";
      const id = state.robot ?? openArena(state.arena)!.example?.robotId ?? "tpl-resgate";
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
        title="A sala não abriu"
        description={failed}
        action={
          <Link className={toolButton({ variant: "primary" })} href="/dashboard/quickbrick/salas">
            Ver as salas
          </Link>
        }
      />
    );
  return boot ? <Workbench {...boot} /> : <div className="grid h-[60vh] place-items-center">{wait("Abrindo o simulador")()}</div>;
}

function Workbench({ state: initial, robot: firstRobot, room: firstRoom = null }: { state: SimState; robot: RobotSpec; room?: RoomState | null }) {
  const [state, setState] = useState(initial);
  const [robot, setRobot] = useState(firstRobot);
  const [speed, setSpeed] = useState<Speed>("1");
  const mobile = useIsMobile();
  const [view, setView] = useState<"3d" | "2d" | null>(null);
  const [camera, setCamera] = useState<Camera>("arena");
  const [beams, setBeams] = useState(false);
  const [tab, setTab] = useState<Tab>("result");
  const [cppOpen, setCppOpen] = useState(false);
  /** escolhendo os checkpoints no mapa */
  const [choosing, setChoosing] = useState(false);
  const [full, setFull] = useState(false);
  /** disposição de antes de o editor ocupar a tela toda, para voltar a ela */
  const [before, setBefore] = useState<Layout | null>(null);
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
  const shown = choosing ? "2d" : (view ?? (mobile ? "2d" : "3d"));
  const layout: Layout = mobile ? "split" : state.layout;

  const { arena: original, example } = useMemo(() => (roomArena ? { arena: roomArena, example: null } : (openArena(state.arena) ?? { arena: EXAMPLES[0].arena(), example: EXAMPLES[0] })), [state.arena, roomArena]);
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
  const key = board ? second(state.arena) : state.arena;
  const saved: SavedProgram = state.programs[key] ?? {};
  // o programa que vem com a arena é o da primeira placa
  const given = board ? null : example;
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
  const leaveFull = useRef(() => {});
  useEffect(() => {
    leaveFull.current = () => showFull(false);
  });
  // tela cheia: a página de trás não rola, e Esc sai (se o editor não o usou)
  useEffect(() => {
    if (!full) return;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    // na captura: depois, o menu do bloco que este Esc fecha já teria sumido
    const leave = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest(".cm-editor, dialog, [role=dialog], .blocklyHtmlInput")) return;
      if (document.querySelector("dialog[open], [role=dialog], .blocklyDragging") || document.querySelector(".blocklyMenu")?.getClientRects().length) return;
      leaveFull.current();
    };
    window.addEventListener("keydown", leave, true);
    return () => {
      document.documentElement.style.overflow = overflow;
      window.removeEventListener("keydown", leave, true);
    };
  }, [full]);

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
    const [a, b] = [programs[ROOM], programs[second(ROOM)]];
    push("program", { mode, cpp: a?.cpp ?? null, cpp2: b?.cpp ?? null, blocks: a?.blocks ?? null, blocks2: b?.blocks ?? null });
  }, [holdsProgram, push, programs, mode]);
  useEffect(() => {
    if (holdsArena && roomArena) push?.("arena", roomArena);
  }, [holdsArena, push, roomArena]);

  const patch = (q: Partial<SimState>) => setState((s) => ({ ...s, ...q }));
  /** `only`: só o editor; sair devolve a disposição de antes */
  function showFull(on: boolean, only = false) {
    setFull(on);
    if (on && only) {
      setBefore(state.layout);
      patch({ layout: "program" });
    } else if (!on && before) {
      patch({ layout: before });
      setBefore(null);
    }
  }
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
      const own = state.programs[i ? second(state.arena) : state.arena] ?? {};
      // segunda placa sem programa neste modo: fica parada
      if (i && !(state.mode === "blocks" ? own.blocks : own.cpp)) return null;
      const from = i ? null : example;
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
      if (layout === "arena") patch({ layout: "split" });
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
    if (tab === "help") setTab("result");
    sim.run(Number(speed));
  }
  function step() {
    if (fresh && !prepare()) return;
    sim.step();
  }

  const line = useSim(store, (s) => s.frame?.line ?? 0, status === "running" ? 80 : 0);
  // acima de 2× a linha muda rápido demais para ajudar
  const showLine = status === "paused" || (status === "running" && Number(speed) <= 2) || (status === "ended" && errors.length === 0);
  // a linha que o quadro traz é a da primeira placa
  const current = showLine && !board ? line : 0;

  /* ------------------------------ arquivos ------------------------------ */
  function changeArena(key: string) {
    const next = openArena(key);
    if (!next || arenaLocked) return;
    reset();
    setChoosing(false);
    if (room) return setRoomArena(next.arena);
    patch({ arena: key });
    setLoad((n) => n + 1);
    if (next.example) {
      setRobot(robotTemplate(next.example.robotId)!);
      patch({ robot: next.example.robotId });
    }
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
  const panel = "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100";
  const bar = "flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-base-300 px-2 py-1.5";
  const label = "text-[11px] font-semibold text-base-content/60";
  return (
    <ToolScope className={full ? "fixed inset-0 z-[45] flex flex-col gap-2 bg-base-200 p-2" : "flex w-full flex-col gap-3 bg-transparent"}>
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

      {!full && room && <RoomBar room={room} parts={["program", "arena"]} other={{ href: `/obr/quickbrick/criador-de-robos?sala=${room.id}`, label: "Ver o robô" }} />}
      {!full && (
        <section aria-label="Preparação" className="grid items-start gap-x-4 gap-y-3 rounded-lg border border-base-300 bg-base-100 p-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_auto_auto]">
          <div className="flex min-w-0 flex-col gap-1">
            <label className="flex min-w-0 flex-col gap-1">
              <span className={label}>Arena</span>
              <ToolSelectBox className="h-8 w-full text-xs" value={state.arena} disabled={arenaLocked} onChange={(e) => changeArena(e.target.value)}>
                {room && <option value={ROOM}>{`Da sala: ${arena.name}`}</option>}
                <optgroup label="Para treinar">
                  {EXAMPLES.map((e) => (
                    <option key={e.id} value={`ex:${e.id}`}>
                      {`${e.level}: ${e.label}`}
                    </option>
                  ))}
                </optgroup>
                {mine.length > 0 && (
                  <optgroup label="Minhas arenas">
                    {mine.map((a) => (
                      <option key={a.id} value={`my:${a.id}`}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </ToolSelectBox>
            </label>
            <p className="text-xs leading-relaxed text-base-content/65">{room ? "Quem edita a arena pode trocar por outra da lista: a sala fica com uma cópia." : (example?.goal ?? "Arena feita no Criador de Arenas deste navegador.")}</p>
            <Link href="/obr/quickbrick/criador-de-arenas" className={toolButton({ variant: "ghost", size: "xs", className: "-ml-2 self-start" })}>
              <Puzzle /> Criar uma arena
            </Link>
          </div>
          {room ? (
            <div className="flex min-w-0 flex-col gap-1">
              <span className={label}>Robô da sala</span>
              <span className="truncate text-sm font-semibold">{robot.name}</span>
            </div>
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
          <div className="flex flex-col items-start gap-1">
            <span className={label}>{`Checkpoints: ${marks.length} de ${MAX_CHECKPOINTS}`}</span>
            <Segmented<"auto" | "manual">
              label="Checkpoints"
              value={manual ? "manual" : "auto"}
              onChange={(m) => {
                if (arenaLocked) return;
                setCheckpoints(m === "auto" ? "auto" : marks);
                setChoosing(m === "manual");
              }}
              options={[
                { value: "auto", label: "Automáticos", title: "O simulador espalha os checkpoints pelo trajeto" },
                { value: "manual", label: "Escolher", title: "Você marca os ladrilhos no mapa" },
              ]}
            />
            {manual && !choosing && !arenaLocked && (
              <ToolButton size="xs" variant="ghost" className="-ml-2" icon={<Flag />} onClick={() => setChoosing(true)}>
                Mudar no mapa
              </ToolButton>
            )}
          </div>
          <div className="flex flex-col items-start gap-1">
            <span className={label}>Etapa</span>
            <Segmented<Stage>
              label="Etapa"
              value={state.stage}
              onChange={(stage) => {
                patch({ stage });
                reset();
              }}
              options={(Object.keys(STAGES) as Stage[]).map((s) => ({ value: s, label: STAGES[s].label, title: STAGES[s].note }))}
            />
            <span className={`${label} mt-1`}>Condições</span>
            <Segmented<"ideal" | "noise" | "real">
              label="Condições da rodada"
              value={state.real ? "real" : state.noise ? "noise" : "ideal"}
              onChange={(c) => {
                patch({ noise: c === "noise", real: c === "real" });
                reset();
              }}
              options={[
                { value: "ideal", label: "Ideal", title: "Sensores perfeitos: o mesmo programa dá sempre o mesmo resultado" },
                { value: "noise", label: "Com ruído", title: "Os sensores leem com pequenos erros" },
                { value: "real", label: "Arena real", title: "Largada, motores, luz e vítimas mudam um pouco a cada rodada" },
              ]}
            />
          </div>
        </section>
      )}

      {why && <InlineAlert type="warning">{why}</InlineAlert>}
      {sim.crash && <InlineAlert type="error">{sim.crash}</InlineAlert>}

      {/* controles da rodada: os mesmos em qualquer disposição da tela */}
      <section aria-label="Rodada" className={`flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-2 py-1.5 ${full || mobile ? "" : "sticky top-[calc(var(--stage-nav-h,4rem)+.5rem)] z-20 shadow-sm"}`}>
        <ToolButton variant="primary" icon={status === "running" ? <Pause /> : <Play />} disabled={!!why} onClick={play}>
          {status === "running" ? "Pausar" : status === "paused" ? "Continuar" : status === "ended" ? "Rodar de novo" : "Iniciar"}
        </ToolButton>
        <ToolButton icon={<StepForward />} disabled={!!why || status === "running"} onClick={step} title="Executa um comando do programa por vez">
          Passo
        </ToolButton>
        <ToolButton icon={<RotateCcw />} disabled={status === "idle"} onClick={reset}>
          Reiniciar
        </ToolButton>
        <ToolButton icon={<Flag />} disabled={status !== "running"} onClick={sim.declareFailure} title="O capitão declara a falha: o robô volta ao último checkpoint">
          Declarar falha
        </ToolButton>
        <ToolSelectBox
          className="h-8 w-24 text-xs"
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
        <Scoreboard store={store} stage={state.stage} />
        <span className="flex-1" />
        {!mobile && (
          <>
            <Segmented<Layout>
              label="Disposição da tela"
              value={layout}
              onChange={(next) => {
                setBefore(null);
                patch({ layout: next });
              }}
              options={[
                { value: "program", label: "Programa", icon: <Code2 />, title: "Só o editor" },
                { value: "split", label: "Lado a lado", icon: <Columns2 /> },
                { value: "arena", label: "Arena", icon: <Box />, title: "Só a simulação" },
              ]}
            />
            <IconButton variant="outline" label={full ? "Sair da tela cheia (Esc)" : "Tela cheia"} icon={full ? <Minimize2 /> : <Maximize2 />} active={full} onClick={() => showFull(!full)} />
          </>
        )}
      </section>

      <div className={`relative grid min-h-0 gap-3 ${full ? "flex-1 grid-rows-1" : mobile ? "" : "h-[max(36rem,calc(100dvh-var(--stage-nav-h,4rem)-5.5rem))]"} ${layout === "split" ? "lg:grid-cols-2" : ""}`}>
        {/* ------------------------------ programa ------------------------------ */}
        {layout !== "arena" && (
          <section aria-label="Programa" className={`order-2 lg:order-1 ${panel}`}>
            <div className={bar}>
              {two && (
                <Segmented<"0" | "1">
                  label="Programa de qual placa"
                  value={board ? "1" : "0"}
                  onChange={(v) => {
                    setSlot(v === "1" ? 1 : 0);
                    setErrors([]);
                  }}
                  options={programmed(robot).map((d, i) => ({ value: i ? "1" : "0", label: `Placa ${i + 1}`, title: d.name }))}
                />
              )}
              <Segmented<Mode>
                label="Linguagem"
                value={state.mode}
                onChange={(mode) => {
                  if (locked) return;
                  patch({ mode });
                  reset();
                }}
                options={[
                  { value: "blocks", label: "Blocos", icon: <Puzzle /> },
                  { value: "cpp", label: "C++", icon: <Code2 /> },
                ]}
              />
              <span className="flex-1" />
              {state.mode === "cpp" && !mobile && !locked && (
                <div className="flex items-center" role="group" aria-label="Editor">
                  <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={() => editor.current?.undo()} />
                  <IconButton label="Refazer (Ctrl+Y)" icon={<Redo2 />} onClick={() => editor.current?.redo()} />
                  <IconButton label="Buscar e trocar (Ctrl+F)" icon={<Search />} onClick={() => editor.current?.search()} />
                  <IconButton label="Diminuir a letra" icon={<AArrowDown />} disabled={size <= 0} onClick={() => patch({ fontSize: FONT_SIZES[size - 1] })} />
                  <IconButton label="Aumentar a letra" icon={<AArrowUp />} disabled={size >= FONT_SIZES.length - 1} onClick={() => patch({ fontSize: FONT_SIZES[size + 1] })} />
                </div>
              )}
              {state.mode === "blocks" && !mobile && !locked && (
                <div className="flex items-center" role="group" aria-label="Editor">
                  <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={() => blockEditor.current?.undo()} />
                  <IconButton label="Refazer (Ctrl+Y)" icon={<Redo2 />} onClick={() => blockEditor.current?.redo()} />
                  <IconButton label="Organizar os blocos" icon={<AlignStartVertical />} onClick={() => blockEditor.current?.tidy()} />
                </div>
              )}
              {state.mode === "blocks" && (
                <ToolButton icon={<Code2 />} onClick={() => setCppOpen(true)}>
                  Ver em C++
                </ToolButton>
              )}
              <ToolMenu
                label="Arquivo"
                icon={<FolderOpen />}
                align="end"
                items={[
                  ...(locked ? [] : [{ label: "Abrir arquivo…", icon: <Upload />, onSelect: () => file.current?.click() }]),
                  { label: "Salvar arquivo", icon: <Download />, onSelect: save },
                  ...(withPins && !locked ? [{ label: "Começar com os pinos do robô", icon: <Cable />, onSelect: () => void startWithPins() }] : []),
                  ...(locked ? [] : ["divider" as const, { label: "Voltar ao inicial", icon: <RotateCcw />, danger: true, onSelect: () => void restore() }]),
                ]}
              />
              {!mobile && !(full && layout === "program") && <IconButton variant="outline" label="Só o editor, em tela cheia" icon={<Maximize2 />} onClick={() => showFull(true, true)} />}
            </div>
            {mobile ? (
              <div className="p-3">
                <p className="mb-2 text-xs text-base-content/65">Para montar e editar programas, use um computador ou tablet. Aqui dá para executar este:</p>
                <pre className="max-h-72 overflow-auto rounded-md bg-base-200/60 p-2 text-[11px] leading-relaxed" tabIndex={0}>
                  {state.mode === "cpp" ? cpp : source}
                </pre>
              </div>
            ) : (
              <div className="min-h-0 flex-1">
                {state.mode === "blocks" ? (
                  <BlockEditor
                    ref={blockEditor}
                    key={`${key}:${load}:${locked}`}
                    readOnly={locked}
                    initial={blocks}
                    onChange={(b) => editing({ blocks: b })}
                    running={(current && fromBlocks?.blocks[current - 1]) || null}
                    wrong={(errors[0] && blockOf(errors[0])) || null}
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
                    line={current}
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
            )}
            {errors.length > 0 && (
              <div role="alert" className="max-h-40 shrink-0 overflow-auto border-t border-error/40 bg-error/5 p-3 text-xs">
                <p className="mb-1 font-bold">{errors.length === 1 ? "Há um erro no programa" : `Há ${errors.length} erros no programa`}</p>
                <ul className="flex flex-col gap-1">
                  {errors.map((e, i) => (
                    <li key={i}>
                      {state.mode === "cpp" ? (
                        <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => editor.current?.goTo(e.line, e.col)}>
                          <b>{`Linha ${e.line}: `}</b>
                          {e.message}
                        </button>
                      ) : (
                        <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => blockEditor.current?.goTo(blockOf(e) ?? "")}>
                          {e.message}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* ------------------------------ simulação ------------------------------ */}
        {layout !== "program" && (
          <section aria-label="Simulação" className={`order-1 lg:order-2 ${panel} ${layout === "arena" ? "lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_minmax(0,1fr)]" : ""}`}>
            <div className={`${bar} ${layout === "arena" ? "lg:col-span-2" : ""}`}>
              {choosing ? (
                <>
                  <p className="text-xs">
                    <b>{`${marks.length} de ${MAX_CHECKPOINTS} checkpoints.`}</b> Clique nos ladrilhos tracejados para marcar ou desmarcar.
                  </p>
                  <span className="flex-1" />
                  <ToolButton size="xs" variant="primary" onClick={() => setChoosing(false)}>
                    Pronto
                  </ToolButton>
                </>
              ) : (
                <>
                  <Segmented
                    label="Vista"
                    value={shown}
                    onChange={setView}
                    options={[
                      { value: "3d", label: "3D", icon: <Box /> },
                      { value: "2d", label: "2D", icon: <MapIcon /> },
                    ]}
                  />
                  {shown === "3d" && (
                    <>
                      <Segmented<Camera>
                        label="Câmera"
                        value={camera}
                        onChange={setCamera}
                        options={[
                          { value: "arena", label: "Arena" },
                          { value: "robot", label: "Seguir o robô" },
                          { value: "top", label: "De cima" },
                        ]}
                      />
                      <ToolSwitch label="Feixes" className="gap-2" checked={beams} onChange={setBeams} />
                    </>
                  )}
                </>
              )}
            </div>
            <div className={`relative bg-slate-900 ${mobile ? "h-72" : layout === "split" ? "min-h-0 flex-[1.35]" : "min-h-0"}`}>
              {shown === "3d" ? (
                <SimView3D key={state.arena} arena={arena} robot={robot} store={store} camera={camera} beams={beams} running={status === "running"} />
              ) : (
                <SimMap2D arena={arena} robot={robot} store={store} onPick={choosing ? pickCheckpoint : undefined} />
              )}
            </div>
            <div className={`flex min-h-0 flex-col ${mobile ? "" : layout === "split" ? "flex-1" : "border-l border-base-300"}`}>
              <ToolTabs<Tab>
                label="Informações da rodada"
                className="shrink-0 border-t border-base-300 px-3"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: "result", label: "Resultado" },
                  { value: "batch", label: "Repetir" },
                  { value: "sensors", label: "Sensores" },
                  { value: "messages", label: "Mensagens" },
                  { value: "help", label: "Ajuda" },
                ]}
              />
              <div className="min-h-40 flex-1 overflow-auto p-3">
                {tab === "result" && <ResultPanel store={store} arena={arena} stage={state.stage} />}
                {tab === "batch" && <BatchPanel batch={batch} onRun={testMany} onWatch={watch} disabled={!!why} />}
                {tab === "sensors" && <SensorsPanel store={store} robot={robot} />}
                {tab === "messages" && <MessagesPanel store={store} />}
                {tab === "help" && <HelpPanel />}
              </div>
            </div>
          </section>
        )}

        {/* só o editor na tela: o robô continua à vista num quadro pequeno */}
        {layout === "program" && status !== "idle" && (
          <button
            type="button"
            className="absolute bottom-10 right-3 z-10 h-40 w-72 overflow-hidden rounded-lg border-2 border-base-300 bg-slate-300 shadow-lg focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Mostrar a arena ao lado do programa"
            title="Mostrar a arena ao lado do programa"
            onClick={() => patch({ layout: "split" })}
          >
            <SimMap2D arena={arena} robot={robot} store={store} />
          </button>
        )}
      </div>

      <ToolDialog
        open={cppOpen}
        onClose={() => setCppOpen(false)}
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
                setCppOpen(false);
              }}
            >
              Continuar em C++
            </ToolButton>
          </>
        }
      >
        <div className="h-[50vh] overflow-hidden rounded-md border border-base-300">{cppOpen && <CodeEditor label="C++ gerado pelos blocos" value={source} errors={[]} line={0} readOnly />}</div>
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
    <dl className="flex items-center gap-4 border-l border-base-300 pl-3 text-xs">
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
