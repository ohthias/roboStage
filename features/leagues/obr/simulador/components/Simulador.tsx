"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Code2, Copy, Download, FolderOpen, Map as MapIcon, Pause, Play, Puzzle, RotateCcw, StepForward, Upload } from "lucide-react";
import { InlineAlert, Segmented, ToolButton, ToolDialog, ToolMenu, ToolScope, ToolSwitch, ToolTabs, useToolConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSelectBox, ToolSpinner, toolButton } from "@/components/kit";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { ARENA_LIBRARY } from "@/features/quickbrick/obr-resgate/lib/arena";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { loadRobot } from "@/features/quickbrick/shared/lib/robot-core/library";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { useSim, useSimulation } from "../hooks/useSimulation";
import { EMPTY_CPP, EXAMPLES } from "../lib/examples";
import { blocksToCpp, type WorkspaceJson } from "../lib/lang/blocks";
import { compile, MAX_SOURCE, type CompileError } from "../lib/lang/compiler";
import { readState, writeState, type Mode, type SavedProgram, type SimState } from "../lib/programs";
import { STAGES, type Stage } from "../lib/sim/referee";
import { cannotRun } from "../lib/sim/runner";
import { clock, HelpPanel, MessagesPanel, ResultPanel, SensorsPanel } from "./Panels";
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
type Tab = "result" | "sensors" | "messages" | "help";
const EMPTY_BLOCKS: WorkspaceJson = { blocks: { blocks: [{ type: "obr_sempre", id: "inicio", x: 24, y: 24 } as never] } };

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
  const [boot, setBoot] = useState<{ state: SimState; robot: RobotSpec } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const state = readState();
      const asked = new URLSearchParams(window.location.search).get("arena");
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
  return boot ? <Workbench {...boot} /> : <div className="grid h-[60vh] place-items-center">{wait("Abrindo o simulador")()}</div>;
}

function Workbench({ state: initial, robot: firstRobot }: { state: SimState; robot: RobotSpec }) {
  const [state, setState] = useState(initial);
  const [robot, setRobot] = useState(firstRobot);
  const [speed, setSpeed] = useState<Speed>("1");
  const mobile = useIsMobile();
  const [view, setView] = useState<"3d" | "2d" | null>(null);
  const [camera, setCamera] = useState<Camera>("arena");
  const [beams, setBeams] = useState(false);
  const [tab, setTab] = useState<Tab>("result");
  const [cppOpen, setCppOpen] = useState(false);
  const [errors, setErrors] = useState<CompileError[]>([]);
  /** muda quando o editor de blocos precisa recarregar o conteúdo */
  const [load, setLoad] = useState(0);
  const [mine, setMine] = useState<LibraryItem[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const sim = useSimulation();
  const { store, status } = sim;
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const shown = view ?? (mobile ? "2d" : "3d");

  const { arena, example } = useMemo(() => openArena(state.arena) ?? { arena: EXAMPLES[0].arena(), example: EXAMPLES[0] }, [state.arena]);
  const saved: SavedProgram = state.programs[state.arena] ?? {};
  const cpp = saved.cpp ?? example?.cpp ?? EMPTY_CPP;
  const blocks = saved.blocks ?? example?.blocks ?? EMPTY_BLOCKS;
  const fromBlocks = useMemo(() => (state.mode === "blocks" || cppOpen ? blocksToCpp(blocks) : null), [state.mode, blocks, cppOpen]);
  const why = useMemo(() => cannotRun(arena, robot), [arena, robot]);

  useEffect(() => {
    const id = setTimeout(() => writeState(state), 300);
    return () => clearTimeout(id);
  }, [state]);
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

  /** mudou algo que a simulação carregou: volta ao começo */
  const { stop } = sim;
  const reset = useCallback(() => {
    stop();
    setErrors([]);
  }, [stop]);
  const patch = (q: Partial<SimState>) => setState((s) => ({ ...s, ...q }));
  const patchProgram = (q: SavedProgram) => setState((s) => ({ ...s, programs: { ...s.programs, [s.arena]: { ...s.programs[s.arena], ...q } } }));
  const editing = (q: SavedProgram) => {
    patchProgram(q);
    if (status !== "idle") reset();
    else if (errors.length) setErrors([]);
  };

  /* ------------------------------ execução ------------------------------ */
  function prepare(): boolean {
    if (why) return false;
    const b = state.mode === "blocks" ? blocksToCpp(blocks) : null;
    if (b?.errors.length) {
      setErrors(b.errors);
      return false;
    }
    const r = compile(b?.source ?? cpp);
    if (!r.ok) {
      setErrors(r.errors);
      return false;
    }
    setErrors([]);
    sim.load({ arena, robot, program: r.program, stage: state.stage, noise: state.noise ? 1 : 0, seed: 20260 });
    return true;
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
  const current = showLine ? line : 0;

  /* ------------------------------ arquivos ------------------------------ */
  function changeArena(key: string) {
    const next = openArena(key);
    if (!next) return;
    reset();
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
  async function restore() {
    const ok = await confirm({
      title: "Voltar ao programa inicial?",
      message: `O programa em ${state.mode === "cpp" ? "C++" : "blocos"} desta arena volta ao começo. Salve um arquivo antes se quiser guardar o que fez.`,
      confirmLabel: "Voltar ao inicial",
    });
    if (!ok) return;
    setState((s) => {
      const p = { ...s.programs[s.arena] };
      delete p[s.mode];
      return { ...s, programs: { ...s.programs, [s.arena]: p } };
    });
    reset();
    setLoad((n) => n + 1);
  }

  const source = fromBlocks?.source ?? "";
  return (
    <ToolScope className="flex w-full flex-col gap-3 bg-transparent">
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

      <section aria-label="Preparação" className="grid items-start gap-3 rounded-lg border border-base-300 bg-base-100 p-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_auto]">
        <div className="flex min-w-0 flex-col gap-1">
          <label className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-base-content/60">Arena</span>
            <ToolSelectBox className="h-8 w-full text-sm" aria-label="Arena" value={state.arena} onChange={(e) => changeArena(e.target.value)}>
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
          <p className="text-xs leading-relaxed text-base-content/65">{example?.goal ?? "Arena feita no Criador de Arenas deste navegador."}</p>
          <Link href="/obr/quickbrick/criador-de-arenas" className={toolButton({ variant: "ghost", size: "xs", className: "self-start" })}>
            <Puzzle /> Criar uma arena
          </Link>
        </div>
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
        <div className="flex flex-col gap-2">
          <Segmented<Stage>
            label="Etapa"
            value={state.stage}
            onChange={(stage) => {
              patch({ stage });
              reset();
            }}
            options={(Object.keys(STAGES) as Stage[]).map((s) => ({ value: s, label: STAGES[s].label, title: STAGES[s].note }))}
          />
          <ToolSwitch
            label="Ruído nos sensores"
            checked={state.noise}
            onChange={(noise) => {
              patch({ noise });
              reset();
            }}
          />
        </div>
      </section>

      {why && <InlineAlert type="warning">{why}</InlineAlert>}

      <div className="grid items-start gap-3 lg:grid-cols-2">
        {/* ------------------------------ programa ------------------------------ */}
        <section aria-label="Programa" className="order-2 flex min-w-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100 lg:order-1">
          <div className="flex flex-wrap items-center gap-2 border-b border-base-300 p-2">
            <Segmented<Mode>
              label="Linguagem"
              value={state.mode}
              onChange={(mode) => {
                patch({ mode });
                reset();
              }}
              options={[
                { value: "blocks", label: "Blocos", icon: <Puzzle /> },
                { value: "cpp", label: "C++", icon: <Code2 /> },
              ]}
            />
            <span className="flex-1" />
            {state.mode === "blocks" && (
              <ToolButton size="xs" icon={<Code2 />} onClick={() => setCppOpen(true)}>
                Ver em C++
              </ToolButton>
            )}
            <ToolMenu
              label="Programa"
              icon={<FolderOpen />}
              align="end"
              items={[
                { label: "Abrir arquivo…", icon: <Upload />, onSelect: () => file.current?.click() },
                { label: "Salvar arquivo", icon: <Download />, onSelect: save },
                "divider",
                { label: "Voltar ao inicial", icon: <RotateCcw />, danger: true, onSelect: () => void restore() },
              ]}
            />
          </div>
          {mobile ? (
            <div className="p-3">
              <p className="mb-2 text-xs text-base-content/65">Para montar e editar programas, use um computador ou tablet. Aqui dá para executar este:</p>
              <pre className="max-h-72 overflow-auto rounded-md bg-base-200/60 p-2 text-[11px] leading-relaxed" tabIndex={0}>
                {state.mode === "cpp" ? cpp : source}
              </pre>
            </div>
          ) : (
            <div className="h-[34rem]">
              {state.mode === "blocks" ? (
                <BlockEditor key={`${state.arena}:${load}`} initial={blocks} onChange={(b) => editing({ blocks: b })} running={(current && fromBlocks?.blocks[current - 1]) || null} />
              ) : (
                <CodeEditor label="Programa em C++" value={cpp} onChange={(v) => editing({ cpp: v })} errors={errors} line={current} />
              )}
            </div>
          )}
          {errors.length > 0 && (
            <div role="alert" className="border-t border-error/40 bg-error/5 p-3 text-xs">
              <p className="mb-1 font-bold">{errors.length === 1 ? "Há um erro no programa" : `Há ${errors.length} erros no programa`}</p>
              <ul className="flex flex-col gap-1">
                {errors.map((e, i) => (
                  <li key={i}>
                    {state.mode === "cpp" && <b>Linha {e.line}: </b>}
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ------------------------------ simulação ------------------------------ */}
        <section aria-label="Simulação" className="order-1 flex min-w-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100 lg:order-2">
          <div className="flex flex-wrap items-center gap-2 border-b border-base-300 p-2">
            <ToolButton variant="primary" icon={status === "running" ? <Pause /> : <Play />} disabled={!!why} onClick={play}>
              {status === "running" ? "Pausar" : status === "paused" ? "Continuar" : status === "ended" ? "Rodar de novo" : "Iniciar"}
            </ToolButton>
            <ToolButton icon={<StepForward />} disabled={!!why || status === "running"} onClick={step} title="Executa um comando do programa por vez">
              Passo
            </ToolButton>
            <ToolButton icon={<RotateCcw />} disabled={status === "idle"} onClick={reset}>
              Reiniciar
            </ToolButton>
            <label className="flex items-center gap-1.5 text-xs">
              Velocidade
              <ToolSelectBox
                className="h-8 w-20 text-xs"
                aria-label="Velocidade"
                value={speed}
                onChange={(e) => {
                  setSpeed(e.target.value as Speed);
                  sim.setSpeed(Number(e.target.value));
                }}
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace("0.25", "¼")}×
                  </option>
                ))}
              </ToolSelectBox>
            </label>
            <Clock store={store} stage={state.stage} />
          </div>
          {sim.crash && (
            <div className="p-2">
              <InlineAlert type="error">{sim.crash}</InlineAlert>
            </div>
          )}
          <div className="relative h-72 bg-slate-900 sm:h-96">
            {shown === "3d" ? (
              <SimView3D key={state.arena} arena={arena} robot={robot} store={store} camera={camera} beams={beams} running={status === "running"} />
            ) : (
              <SimMap2D arena={arena} robot={robot} store={store} />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-base-300 p-2">
            <Segmented
              label="Vista"
              size="xs"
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
                  size="xs"
                  value={camera}
                  onChange={setCamera}
                  options={[
                    { value: "arena", label: "Arena" },
                    { value: "robot", label: "Seguir o robô" },
                    { value: "top", label: "De cima" },
                  ]}
                />
                <ToolSwitch label="Feixes" checked={beams} onChange={setBeams} />
              </>
            )}
          </div>
          <ToolTabs<Tab>
            label="Informações da rodada"
            className="border-t border-base-300 px-3"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "result", label: "Resultado" },
              { value: "sensors", label: "Sensores" },
              { value: "messages", label: "Mensagens" },
              { value: "help", label: "Ajuda" },
            ]}
          />
          <div className="max-h-[26rem] min-h-40 overflow-auto p-3">
            {tab === "result" && <ResultPanel store={store} arena={arena} stage={state.stage} />}
            {tab === "sensors" && <SensorsPanel store={store} robot={robot} />}
            {tab === "messages" && <MessagesPanel store={store} />}
            {tab === "help" && <HelpPanel />}
          </div>
        </section>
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

function Clock({ store, stage }: { store: ReturnType<typeof useSimulation>["store"]; stage: Stage }) {
  const t = useSim(store, (s) => Math.floor(s.frame?.t ?? 0));
  const points = useSim(store, (s) => s.frame?.score.total ?? 0);
  return (
    <span className="ml-auto font-mono text-sm font-bold tabular-nums" title={`Rodada de ${clock(STAGES[stage].seconds)}`}>
      {`${clock(t)}  ${points} pts`}
    </span>
  );
}
