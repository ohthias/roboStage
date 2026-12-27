"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Box,
  CircleAlert,
  CircleCheck,
  Clapperboard,
  Columns2,
  Copy,
  FileJson,
  FilePlus2,
  FolderOpen,
  Plus,
  Puzzle,
  Redo2,
  Square,
  Theater,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
} from "lucide-react";
import {
  IconButton,
  InfoTile,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolInput,
  ToolMenu,
  ToolScope,
  ToolSwitch,
  ToolTabs,
  useToolConfirm,
} from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSelectBox, ToolSpinner, toolButton } from "@/components/kit";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { useUndoable, useUndoShortcuts } from "@/lib/hooks/useUndoable";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { ColorField, NumField, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { SENSOR_COLOR } from "@/features/quickbrick/shared/components/stage/RobotArt";
import { useRobotLibrary } from "@/features/quickbrick/shared/components/stage/RobotPicker";
import {
  CHASSIS_LABEL,
  DRIVE_LABEL,
  GRIPPER_LABEL,
  SENSOR_LABEL,
  type ChassisShape,
  type DriveKind,
  type GripperKind,
  type RobotSensor,
  type RobotSpec,
  type SensorKind,
} from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotSize, topSpeed, topTurnRate } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { deleteRobot, lastRobotId, loadRobot, saveRobot } from "@/features/quickbrick/shared/lib/robot-core/library";
import { DRIVES, duplicateRobot, GRIPPERS, LIMITS, MAX_SENSORS, newSensor, sameRobot, sanitizeRobot, SENSOR_KINDS, SHAPES } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { ROBOT_TEMPLATES, robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { verifyForRescue, verifyRobot, type RobotCheck } from "@/features/quickbrick/shared/lib/robot-core/verify";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import RobotPlan2D from "./RobotPlan2D";
import { textLink } from "@/components/kit/TextLink";

const RobotView3D = dynamic(() => import("./RobotView3D"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center bg-slate-900 text-slate-200">
      <ToolSpinner size="md" aria-label="Carregando o 3D" />
    </div>
  ),
});

type Open = { robot: RobotSpec; saved: boolean };

export default function RobotBuilder() {
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const id = new URLSearchParams(window.location.search).get("robot") ?? (await lastRobotId().catch(() => undefined));
      const found = id ? await loadRobot(id).catch(() => null) : null;
      if (alive) setOpen(found ? { robot: found, saved: true } : { robot: duplicateRobot(ROBOT_TEMPLATES[0].build(), "Meu robô"), saved: false });
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!open)
    return (
      <div className="grid h-[60vh] place-items-center">
        <ToolSpinner size="md" aria-label="Abrindo o robô" />
      </div>
    );
  return <Editor key={open.robot.id} initial={open.robot} wasSaved={open.saved} onOpen={setOpen} />;
}

type SaveState = "new" | "saved" | "saving" | "error";
type ViewMode = "2d" | "split" | "3d";
type Tab = "body" | "sensors" | "gripper" | "check";

function Editor({ initial, wasSaved, onOpen }: { initial: RobotSpec; wasSaved: boolean; onOpen: (o: Open) => void }) {
  const { value: robot, ref, live, commit, checkpoint, undo, redo, canUndo, canRedo } = useUndoable<RobotSpec>(initial);
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const mobile = useIsMobile();
  const [view, setView] = useState<ViewMode>("split");
  const [tab, setTab] = useState<Tab>("body");
  const [picked, setSelected] = useState<string | null>(null);
  const [beams, setBeams] = useState(true);
  const [state, setState] = useState<SaveState>(wasSaved ? "saved" : "new");
  const [modal, setModal] = useState<null | "library" | "new">(null);
  const file = useRef<HTMLInputElement>(null);

  useUndoShortcuts(undo, redo);

  /* ------------------------------ salvamento ------------------------------ */
  // A revisão fica fora do histórico: desfazer não pode voltar a revisão.
  const stored = useRef<RobotSpec | null>(wasSaved ? initial : null);
  const flush = useCallback(
    async (force = false) => {
      const now = ref.current;
      const last = stored.current;
      if (last ? sameRobot(now, last) : !force && sameRobot(now, initial)) return last ?? now;
      const next: RobotSpec = { ...now, revision: last ? last.revision + 1 : 1, updatedAt: new Date().toISOString() };
      setState("saving");
      try {
        stored.current = next;
        await saveRobot(next);
        setState("saved");
      } catch {
        stored.current = last;
        setState("error");
      }
      return next;
    },
    [ref, initial],
  );
  useEffect(() => {
    const id = setTimeout(() => void flush(), 500);
    return () => clearTimeout(id);
  }, [robot, flush]);
  useEffect(() => {
    const now = () => void flush();
    window.addEventListener("pagehide", now);
    return () => {
      window.removeEventListener("pagehide", now);
      now();
    };
  }, [flush]);

  async function openRobot(r: RobotSpec, saved: boolean) {
    await flush();
    if (!saved) await saveRobot(r);
    window.history.replaceState(null, "", `?robot=${encodeURIComponent(r.id)}`);
    setModal(null);
    onOpen({ robot: r, saved: true });
  }

  async function importJson(f: File) {
    try {
      const r = sanitizeRobot(JSON.parse(await f.text()));
      if (!r) throw new Error("inválido");
      // o mesmo id já existe aqui: abre como cópia, sem sobrescrever
      const taken = (await loadRobot(r.id)) || robotTemplate(r.id);
      await openRobot(taken ? duplicateRobot(r, `${r.name} (importado)`) : r, false);
      addToast(`Robô “${r.name}” aberto.`);
    } catch {
      addToast("Arquivo inválido: não parece um robô do Criador de Robôs.", "error");
    }
  }

  /* ------------------------------ edição ------------------------------ */
  const selected = robot.sensors.some((s) => s.id === picked) ? picked : null;
  const select = useCallback((id: string | null) => {
    setSelected(id);
    if (id) setTab("sensors");
  }, []);
  const patchSensor = (id: string, q: Partial<RobotSensor>) => live({ ...ref.current, sensors: ref.current.sensors.map((s) => (s.id === id ? { ...s, ...q } : s)) });

  const checks = useMemo(() => verifyRobot(robot), [robot]);
  const rescue = useMemo(() => verifyForRescue(robot), [robot]);
  const problems = checks.length;
  const size = robotSize(robot);

  const show2d = view !== "3d";
  const show3d = view !== "2d";
  // no celular não cabe a tela dividida: um de cada vez
  const mode: ViewMode = mobile && view === "split" ? "3d" : view;

  return (
    <ToolScope className="flex w-full flex-col gap-3 bg-transparent">
      {dialog}
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Abrir arquivo de robô"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importJson(f);
          e.target.value = "";
        }}
      />

      <header className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2">
        <ToolMenu
          label="Arquivo"
          icon={<FolderOpen />}
          items={[
            { label: "Meus robôs…", icon: <Bot />, onSelect: () => setModal("library") },
            { label: "Novo robô…", icon: <FilePlus2 />, onSelect: () => setModal("new") },
            { label: "Duplicar", icon: <Copy />, onSelect: () => void openRobot(duplicateRobot(robot), false).then(() => addToast("Cópia criada.")) },
            "divider",
            { label: "Abrir arquivo .json…", icon: <Upload />, onSelect: () => file.current?.click() },
            {
              label: "Salvar arquivo .json",
              icon: <FileJson />,
              onSelect: () =>
                void flush().then((r) => download(new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }), `${slugify(robot.name, "robo")}.robo.json`)),
            },
          ]}
        />
        <ToolInput
          aria-label="Nome do robô"
          icon={<Bot />}
          className="w-44 sm:w-56"
          value={robot.name}
          maxLength={80}
          onFocus={checkpoint}
          onChange={(e) => live({ ...robot, name: e.target.value })}
        />
        <span role="status">
          <ToolBadge tone={state === "saved" ? "success" : state === "error" ? "warning" : "paper"}>
            {{ new: "Ainda não salvo", saved: "Salvo neste navegador", saving: "Salvando…", error: "Não foi possível salvar" }[state]}
          </ToolBadge>
        </span>
        <div className="flex-1" />
        <Segmented
          label="Vista"
          value={mode}
          onChange={setView}
          options={[
            { value: "2d", label: "2D", icon: <Square /> },
            ...(mobile ? [] : [{ value: "split" as const, label: "2D + 3D", icon: <Columns2 /> }]),
            { value: "3d", label: "3D", icon: <Box /> },
          ]}
        />
        <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} onClick={undo} disabled={!canUndo} />
        <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={redo} disabled={!canRedo} />
      </header>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className={mode === "split" ? "grid overflow-hidden rounded-lg border border-base-300 xl:grid-cols-2" : "overflow-hidden rounded-lg border border-base-300"}>
            {(mode === "split" ? show3d : mode === "3d") && (
              <div className="h-[22rem] sm:h-[30rem]">
                <RobotView3D robot={robot} selected={selected} onSelect={select} beams={beams} onBeams={setBeams} />
              </div>
            )}
            {(mode === "split" ? show2d : mode === "2d") && (
              <div className="h-[22rem] bg-base-100 sm:h-[30rem]">
                <RobotPlan2D robot={robot} selected={selected} beams={beams} onSelect={select} onMoveStart={checkpoint} onMove={(id, x, y) => patchSensor(id, { x, y })} />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <InfoTile label="Largura × comprimento" value={`${Math.round(size.width)} × ${Math.round(size.length)}`} unit="mm" />
            <InfoTile label="Altura" value={Math.round(size.height)} unit="mm" />
            <InfoTile label="Velocidade máxima" value={(topSpeed(robot) / 10).toFixed(0)} unit="cm/s" hint="Estimada, sem carga" />
            <InfoTile label="Giro no lugar" value={topTurnRate(robot).toFixed(0)} unit="°/s" hint="Estimado, sem carga" />
          </div>
          <UseIt onLeave={() => flush(true)} />
        </div>

        <aside className="rounded-lg border border-base-300 bg-base-100">
          <ToolTabs
            label="Partes do robô"
            className="px-2"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "body", label: "Corpo" },
              { value: "sensors", label: "Sensores", count: robot.sensors.length || undefined },
              { value: "gripper", label: "Garra" },
              { value: "check", label: "Conferir", count: problems || undefined },
            ]}
          />
          <div className="flex flex-col gap-4 p-3">
            {tab === "body" && <BodyPanel robot={robot} live={live} commit={commit} checkpoint={checkpoint} />}
            {tab === "sensors" && (
              <SensorsPanel robot={robot} commit={commit} checkpoint={checkpoint} selected={selected} onSelect={setSelected} patch={patchSensor} />
            )}
            {tab === "gripper" && <GripperPanel robot={robot} live={live} commit={commit} checkpoint={checkpoint} />}
            {tab === "check" && <ChecksPanel checks={checks} rescue={rescue} onShow={select} />}
          </div>
        </aside>
      </div>

      <LibraryDialog
        open={modal === "library"}
        current={robot.id}
        onClose={() => setModal(null)}
        onOpen={(r) => void openRobot(r, true)}
        onNew={() => setModal("new")}
        onDelete={async (r) => {
          const ok = await confirm({
            title: `Excluir “${r.name}”?`,
            message: "O robô sai deste navegador. As cenas e palcos que já o usam guardam a própria cópia e não mudam.",
            confirmLabel: "Excluir",
          });
          if (ok) await deleteRobot(r.id);
        }}
      />
      <ToolDialog open={modal === "new"} onClose={() => setModal(null)} title="Novo robô" description="Escolha um ponto de partida. Dá para mudar tudo depois." size="md">
        <ul className="grid gap-2 pb-2">
          {ROBOT_TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className="w-full rounded-lg border border-base-300 px-3 py-2 text-left transition hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => void openRobot(duplicateRobot(t.build(), t.label), false)}
              >
                <span className="block text-sm font-semibold">{t.label}</span>
                <span className="block text-xs text-base-content/60">{t.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </ToolDialog>
    </ToolScope>
  );
}

/* ------------------------------------------------------------------ */
/*                                painéis                             */
/* ------------------------------------------------------------------ */

type PanelProps = { robot: RobotSpec; live: (r: RobotSpec) => void; commit: (r: RobotSpec) => void; checkpoint: () => void };

const Title = ({ children }: { children: React.ReactNode }) => <h2 className="text-xs font-bold">{children}</h2>;
const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-2">{children}</div>;

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
      <ToolSelectBox className="h-7 w-full text-xs" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </ToolSelectBox>
    </label>
  );
}

const opts = <T extends string>(list: T[], labels: Record<T, string>) => list.map((v) => ({ value: v, label: labels[v] }));
const range = ([min, max]: readonly [number, number]) => ({ min, max });

function BodyPanel({ robot: r, live, commit, checkpoint }: PanelProps) {
  const chassis = (q: Partial<RobotSpec["chassis"]>) => live({ ...r, chassis: { ...r.chassis, ...q } });
  const drive = (q: Partial<RobotSpec["drive"]>) => live({ ...r, drive: { ...r.drive, ...q } });
  const motors = (q: Partial<RobotSpec["motors"]>) => live({ ...r, motors: { ...r.motors, ...q } });
  const look = (q: Partial<RobotSpec["appearance"]>) => live({ ...r, appearance: { ...r.appearance, ...q } });
  const f = { onFocus: checkpoint, unit: "mm" };
  const d = r.drive;
  const moves = d.kind !== "static";
  return (
    <>
      <section className="flex flex-col gap-2">
        <Title>Carroceria</Title>
        <Choice<ChassisShape> label="Formato" value={r.chassis.shape} options={opts(SHAPES, CHASSIS_LABEL)} onChange={(shape) => commit({ ...r, chassis: { ...r.chassis, shape } })} />
        <Grid>
          <NumField label="Largura" {...f} {...range(LIMITS.width)} value={r.chassis.width} onChange={(width) => chassis({ width })} />
          <NumField label="Comprimento" {...f} {...range(LIMITS.length)} value={r.chassis.length} onChange={(length) => chassis({ length })} />
          <NumField label="Altura" {...f} {...range(LIMITS.height)} value={r.chassis.height} onChange={(height) => chassis({ height })} />
          <NumField label="Vão livre do chão" {...f} {...range(LIMITS.clearance)} value={r.chassis.clearance} onChange={(clearance) => chassis({ clearance })} />
        </Grid>
      </section>
      <section className="flex flex-col gap-2">
        <Title>Rodas</Title>
        <Choice<DriveKind> label="Locomoção" value={d.kind} options={opts(DRIVES, DRIVE_LABEL)} onChange={(kind) => commit({ ...r, drive: { ...d, kind } })} />
        {moves && (
          <Grid>
            <NumField label="Diâmetro" {...f} {...range(LIMITS.wheelDiameter)} value={d.wheelDiameter} onChange={(wheelDiameter) => drive({ wheelDiameter })} />
            <NumField label="Largura da roda" {...f} {...range(LIMITS.wheelWidth)} value={d.wheelWidth} onChange={(wheelWidth) => drive({ wheelWidth })} />
            <NumField label="Entre esq. e dir." {...f} {...range(LIMITS.trackWidth)} value={d.trackWidth} onChange={(trackWidth) => drive({ trackWidth })} />
            {d.kind !== "two-wheel" && <NumField label="Entre eixos" {...f} {...range(LIMITS.wheelBase)} value={d.wheelBase} onChange={(wheelBase) => drive({ wheelBase })} />}
            <NumField label="Eixo à frente" {...f} {...range(LIMITS.offset)} value={d.axleY} onChange={(axleY) => drive({ axleY })} />
            {d.kind === "two-wheel" && d.casterY !== null && <NumField label="Roda boba à frente" {...f} {...range(LIMITS.offset)} value={d.casterY} onChange={(casterY) => drive({ casterY })} />}
          </Grid>
        )}
        {d.kind === "two-wheel" && <ToolSwitch label="Roda boba" checked={d.casterY !== null} onChange={(on) => commit({ ...r, drive: { ...d, casterY: on ? -Math.sign(d.axleY || -1) * r.chassis.length * 0.33 : null } })} />}
      </section>
      {moves && (
        <section className="flex flex-col gap-2">
          <Title>Motores</Title>
          <Grid>
            <NumField label="Rotação máxima" unit="rpm" onFocus={checkpoint} {...range(LIMITS.maxRpm)} value={r.motors.maxRpm} onChange={(maxRpm) => motors({ maxRpm })} />
            <NumField label="Tempo de resposta" unit="ms" onFocus={checkpoint} {...range(LIMITS.responseMs)} value={r.motors.responseMs} onChange={(responseMs) => motors({ responseMs })} />
          </Grid>
        </section>
      )}
      <section className="flex flex-col gap-2">
        <Title>Cores</Title>
        <div className="grid grid-cols-4 gap-2">
          <ColorField label="Corpo" value={r.appearance.body} onFocus={checkpoint} onChange={(body) => look({ body })} />
          <ColorField label="Detalhe" value={r.appearance.accent} onFocus={checkpoint} onChange={(accent) => look({ accent })} />
          <ColorField label="Rodas" value={r.appearance.wheels} onFocus={checkpoint} onChange={(wheels) => look({ wheels })} />
          <ColorField label="LED" value={r.appearance.led} onFocus={checkpoint} onChange={(led) => look({ led })} />
        </div>
      </section>
      <TextField label="Anotações" multiline rows={2} value={r.notes} onFocus={checkpoint} onChange={(notes) => live({ ...r, notes: notes.slice(0, 4000) })} />
    </>
  );
}

function SensorsPanel({
  robot: r,
  commit,
  checkpoint,
  selected,
  onSelect,
  patch,
}: Omit<PanelProps, "live"> & { selected: string | null; onSelect: (id: string | null) => void; patch: (id: string, q: Partial<RobotSensor>) => void }) {
  const s = r.sensors.find((x) => x.id === selected);
  const full = r.sensors.length >= MAX_SENSORS;
  function add(kind: SensorKind) {
    const n = r.sensors.filter((x) => x.kind === kind).length + 1;
    const front = Math.round(r.chassis.length / 2);
    const top = r.chassis.clearance + r.chassis.height;
    const at: Partial<RobotSensor> =
      kind === "gyro" ? { x: 0, y: 0, z: top + 6 } : kind === "line" || kind === "color" ? { x: ((n % 5) - 2) * 14, y: front + 8 } : { x: 0, y: front + 2, z: Math.round(r.chassis.clearance + r.chassis.height * 0.5) };
    const next = newSensor(kind, { ...at, name: `${SENSOR_LABEL[kind]} ${n}` });
    commit({ ...r, sensors: [...r.sensors, next] });
    onSelect(next.id);
  }
  return (
    <>
      <section className="flex flex-col gap-2">
        <Title>Adicionar</Title>
        <div className="flex flex-wrap gap-1">
          {SENSOR_KINDS.map((k) => (
            <ToolButton key={k} size="xs" icon={<Plus />} disabled={full} onClick={() => add(k)}>
              {SENSOR_LABEL[k]}
            </ToolButton>
          ))}
        </div>
        {full && <p className="text-xs text-base-content/60">O limite é de {MAX_SENSORS} sensores.</p>}
      </section>
      {r.sensors.length === 0 ? (
        <ToolEmpty title="Nenhum sensor" description="Sem sensores o robô anda às cegas. Comece por dois de linha." />
      ) : (
        <ul className="max-h-52 overflow-auto rounded-md border border-base-300">
          {r.sensors.map((x) => (
            <li key={x.id} className="border-b border-base-300/70 last:border-0">
              <button
                type="button"
                aria-pressed={x.id === selected}
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${x.id === selected ? "bg-primary/10 font-semibold" : ""}`}
                onClick={() => onSelect(x.id === selected ? null : x.id)}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: SENSOR_COLOR[x.kind] }} />
                <span className="flex-1 truncate">{x.name || SENSOR_LABEL[x.kind]}</span>
                <span className="text-[11px] text-base-content/55">{SENSOR_LABEL[x.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {s && (
        <section className="flex flex-col gap-2">
          <Title>{s.name || SENSOR_LABEL[s.kind]}</Title>
          <TextField label="Nome" value={s.name} onFocus={checkpoint} onChange={(v) => patch(s.id, { name: v.slice(0, 60) })} />
          <Grid>
            <NumField label="Para a direita" unit="mm" {...range(LIMITS.offset)} value={s.x} onFocus={checkpoint} onChange={(x) => patch(s.id, { x })} />
            <NumField label="Para a frente" unit="mm" {...range(LIMITS.offset)} value={s.y} onFocus={checkpoint} onChange={(y) => patch(s.id, { y })} />
            <NumField label="Altura do chão" unit="mm" {...range(LIMITS.sensorZ)} value={s.z} onFocus={checkpoint} onChange={(z) => patch(s.id, { z })} />
            {(s.kind === "distance" || s.kind === "touch") && <NumField label="Direção" unit="°" min={-180} max={180} step={5} value={s.angle} onFocus={checkpoint} onChange={(angle) => patch(s.id, { angle })} />}
            {s.kind === "distance" && (
              <>
                <NumField label="Alcance" unit="mm" step={10} {...range(LIMITS.range)} value={s.range} onFocus={checkpoint} onChange={(v) => patch(s.id, { range: v })} />
                <NumField label="Abertura" unit="°" {...range(LIMITS.fov)} value={s.fov} onFocus={checkpoint} onChange={(fov) => patch(s.id, { fov })} />
              </>
            )}
            {(s.kind === "line" || s.kind === "color") && <NumField label="Área lida" unit="mm" {...range(LIMITS.spot)} value={s.spot} onFocus={checkpoint} onChange={(spot) => patch(s.id, { spot })} />}
          </Grid>
          <div className="flex gap-1">
            <ToolButton
              size="xs"
              icon={<Copy />}
              disabled={full}
              title="Cria um igual do outro lado do robô"
              onClick={() => {
                const { id: _id, ...rest } = s;
                const twin = newSensor(s.kind, { ...rest, x: s.x === 0 ? 14 : -s.x, angle: -s.angle, name: `${s.name} (espelho)`.slice(0, 60) });
                commit({ ...r, sensors: [...r.sensors, twin] });
                onSelect(twin.id);
              }}
            >
              Espelhar
            </ToolButton>
            <ToolButton
              size="xs"
              variant="danger"
              icon={<Trash2 />}
              onClick={() => {
                commit({ ...r, sensors: r.sensors.filter((x) => x.id !== s.id) });
                onSelect(null);
              }}
            >
              Excluir
            </ToolButton>
          </div>
        </section>
      )}
      <p className="text-xs leading-relaxed text-base-content/60">Arraste o sensor na planta 2D, ou selecione-o e use as setas (Shift anda 10 mm).</p>
    </>
  );
}

function GripperPanel({ robot: r, live, commit, checkpoint }: PanelProps) {
  const g = r.gripper;
  const patch = (q: Partial<NonNullable<RobotSpec["gripper"]>>) => g && live({ ...r, gripper: { ...g, ...q } });
  const f = { onFocus: checkpoint, unit: "mm" };
  return (
    <>
      <Choice<GripperKind | "none">
        label="Mecanismo"
        value={g?.kind ?? "none"}
        options={[{ value: "none", label: "Sem garra" }, ...opts(GRIPPERS, GRIPPER_LABEL)]}
        onChange={(kind) =>
          commit({
            ...r,
            gripper: kind === "none" ? null : { ...(g ?? { y: Math.round(r.chassis.length / 2), z: Math.round(r.chassis.clearance + r.chassis.height * 0.5), reach: 70, opening: 80 }), kind },
          })
        }
      />
      {g ? (
        <>
          <Grid>
            <NumField label="Fixação à frente" {...f} {...range(LIMITS.offset)} value={g.y} onChange={(y) => patch({ y })} />
            <NumField label="Altura da fixação" {...f} {...range(LIMITS.sensorZ)} value={g.z} onChange={(z) => patch({ z })} />
            <NumField label="Avanço" {...f} {...range(LIMITS.reach)} value={g.reach} onChange={(reach) => patch({ reach })} />
            <NumField label="Abertura" {...f} {...range(LIMITS.opening)} value={g.opening} onChange={(opening) => patch({ opening })} />
          </Grid>
          <p className="text-xs leading-relaxed text-base-content/60">Use “Testar peças” no 3D para ver o mecanismo se mexer.</p>
        </>
      ) : (
        <ToolEmpty title="Sem garra" description="Escolha garra ou pá para recolher vítimas ou objetos de cena." />
      )}
    </>
  );
}

const LEVEL = {
  ok: { icon: <CircleCheck className="size-4 text-success" />, label: "Certo" },
  warning: { icon: <TriangleAlert className="size-4 text-warning" />, label: "Atenção" },
  error: { icon: <CircleAlert className="size-4 text-error" />, label: "Problema" },
} as const;

function CheckList({ items, onShow }: { items: RobotCheck[]; onShow: (id: string) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.id} className="flex gap-2 text-xs leading-relaxed">
          <span className="mt-0.5 shrink-0" role="img" aria-label={LEVEL[c.level].label}>
            {LEVEL[c.level].icon}
          </span>
          <span className="min-w-0">
            <b className="block">{c.title}</b>
            <span className="text-base-content/65">{c.detail}</span>
            {c.sensorId && (
              <button type="button" className={textLink("inline", "ml-1")} onClick={() => onShow(c.sensorId!)}>
                Mostrar
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ChecksPanel({ checks, rescue, onShow }: { checks: RobotCheck[]; rescue: RobotCheck[]; onShow: (id: string) => void }) {
  return (
    <>
      <section className="flex flex-col gap-2">
        <Title>Montagem</Title>
        {checks.length ? <CheckList items={checks} onShow={onShow} /> : <p className="text-xs text-base-content/65">Nenhum problema encontrado.</p>}
      </section>
      <section className="flex flex-col gap-2">
        <Title>Cabe na arena do Resgate?</Title>
        <CheckList items={rescue} onShow={onShow} />
        <p className="text-xs leading-relaxed text-base-content/60">Compara com as medidas do manual da OBR Resgate 2026. Não substitui a vistoria do evento.</p>
      </section>
    </>
  );
}

function UseIt({ onLeave }: { onLeave: () => Promise<unknown> }) {
  const go = [
    { href: "/obr/quickbrick/criador-de-arenas", label: "Arena do Resgate", icon: <Puzzle /> },
    { href: "/obr/quickbrick/design-de-palcos", label: "Design de Palcos", icon: <Theater /> },
    { href: "/obr/quickbrick/mapa-de-palco", label: "Criador de Cenas", icon: <Clapperboard /> },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2">
      <span className="text-xs font-semibold">Usar este robô em:</span>
      {go.map((g) => (
        <Link key={g.href} href={g.href} className={toolButton({ size: "xs" })} onClick={() => void onLeave()}>
          {g.icon} {g.label}
        </Link>
      ))}
    </div>
  );
}

function LibraryDialog({
  open,
  current,
  onClose,
  onOpen,
  onNew,
  onDelete,
}: {
  open: boolean;
  current: string;
  onClose: () => void;
  onOpen: (r: RobotSpec) => void;
  onNew: () => void;
  onDelete: (r: RobotSpec) => void;
}) {
  const robots = useRobotLibrary();
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title="Meus robôs"
      description="Ficam salvos neste navegador. Para levar a outro aparelho, salve o arquivo .json."
      size="md"
      footer={
        <ToolButton variant="primary" icon={<FilePlus2 />} onClick={onNew}>
          Novo robô
        </ToolButton>
      }
    >
      {robots.length === 0 ? (
        <ToolEmpty icon={<Bot />} title="Nenhum robô salvo" description="Mude algo no robô aberto e ele aparece aqui." />
      ) : (
        <ul className="space-y-1.5 pb-2">
          {robots.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-lg border border-base-300 px-3 py-2">
              <span className="size-3 shrink-0 rounded-full" style={{ background: r.appearance.body }} />
              <button type="button" className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-primary" onClick={() => (r.id === current ? onClose() : onOpen(r))}>
                <span className="block truncate text-sm font-semibold">{r.name}</span>
                <span className="block text-xs text-base-content/55">
                  {`${DRIVE_LABEL[r.drive.kind]} · ${r.sensors.length} ${r.sensors.length === 1 ? "sensor" : "sensores"} · ${new Date(r.updatedAt).toLocaleDateString("pt-BR")}`}
                </span>
              </button>
              {r.id === current ? <ToolBadge tone="primary">aberto</ToolBadge> : <IconButton size="xs" label={`Excluir ${r.name}`} icon={<Trash2 />} onClick={() => onDelete(r)} />}
            </li>
          ))}
        </ul>
      )}
    </ToolDialog>
  );
}
