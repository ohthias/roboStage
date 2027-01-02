"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowDownToLine, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Cable, Calculator, Copy, FlipHorizontal2, Layers, ListChecks, ListOrdered, Mountain, Printer, RotateCw, Ruler, Trash2, Wand2, X } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolMenu } from "@robostage/stageui";
import { ToolRange, ToolSpinner } from "@/components/kit";
import { ColorField, NumField, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { dropPart, newPart, planFrom, assemble, snapStep, withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { addPart, buildSteps, changePart, readiness, removePart, twinOf } from "@/features/quickbrick/shared/lib/robot-core/bench";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { isPlateRef } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { isCustom } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { turnRobot } from "@/features/quickbrick/shared/lib/robot-core/studio-import";
import { COLOR_NAME } from "@/features/quickbrick/shared/lib/robot-core/lego-parts";
import { LIMITS, MAX_PARTS } from "@/features/quickbrick/shared/lib/robot-core/spec";
import CreatePartDialog from "./CreatePartDialog";
import EngineeringPanel from "./EngineeringPanel";
import PartsListDialog from "./PartsListDialog";
import PartsPlan2D from "./PartsPlan2D";
import PlateEditor from "./PlateEditor";
import PartsTray, { facts, Thumb } from "./PartsTray";
import SlopeTest from "./SlopeTest";
import WiringPanel from "./WiringPanel";

const RobotView3D = dynamic(() => import("./RobotView3D"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center">
      <ToolSpinner size="md" aria-label="Carregando a bancada" />
    </div>
  ),
});

interface Props {
  robot: RobotSpec;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** estado atual, mesmo no meio de um arraste */
  read: () => RobotSpec;
  live: (r: RobotSpec) => void;
  commit: (r: RobotSpec) => void;
  checkpoint: () => void;
  beams: boolean;
  onBeams: (v: boolean) => void;
  onAuto: () => void;
  onExport: () => void;
}

/** Bancada de montagem: robô no centro, bandeja embaixo, conferência do lado. */
export default function Bench({ robot, selected, onSelect, read, live, commit, checkpoint, beams, onBeams, onAuto, onExport }: Props) {
  const [mode, setMode] = useState<"build" | "steps" | "slope" | "wires" | "calc" | "plates">("build");
  const [plan, setPlan] = useState<"3d" | "2d">("3d");
  const [both, setBoth] = useState(true);
  const [step, setStep] = useState(0);
  const [list, setList] = useState(false);
  /** peça própria aberta: `null` fechado, "" nova, ou a que está sendo mudada */
  const [making, setMaking] = useState<string | null>(null);
  const { parts } = robot;
  const part = parts.find((p) => p.id === selected) ?? null;
  const steps = useMemo(() => buildSteps(parts), [parts]);
  const now = steps[Math.min(step, steps.length - 1)];
  // no passo a passo o robô só tem o que já foi montado; as medidas não mudam
  const shown = useMemo(() => {
    if (mode !== "steps") return robot;
    const on = new Set(steps.slice(0, step + 1).flatMap((x) => x.ids));
    const partial = parts.filter((p) => on.has(p.id));
    return { ...robot, parts: partial, gripper: partial.some((p) => partDef(p.ref)?.gripper) ? robot.gripper : null };
  }, [mode, robot, parts, steps, step]);

  const put = (next: RobotPart[]) => commit(withParts(read(), next));
  const slide = (id: string, q: Partial<RobotPart>) => live(withParts(read(), changePart(read().parts, id, q, both)));
  const nudge = (q: Partial<RobotPart>) => {
    checkpoint();
    slide(part!.id, q);
  };
  const act = part && {
    turn: (k: "yaw" | "pitch" | "roll") => put(changePart(parts, part.id, { [k]: (part[k] + 90) % 360 }, both)),
    drop: () => put(changePart(parts, part.id, { z: dropPart(parts.filter((p) => p.id !== twinOf(parts, part)?.id), part).z }, both)),
    copy: () => {
      const { id: _id, ...rest } = part;
      const twin = newPart(part.ref, { ...rest, y: part.y + (partDef(part.ref)!.system === "lego" ? 8 : 10) });
      put([...parts, twin]);
      onSelect(twin.id);
    },
    mirror: () => {
      const { id: _id, ...rest } = part;
      const twin = newPart(part.ref, { ...rest, x: -part.x, yaw: (360 - part.yaw) % 360, roll: (360 - part.roll) % 360 });
      put([...parts, twin]);
      onSelect(twin.id);
    },
    remove: () => {
      put(removePart(parts, part.id, both));
      onSelect(null);
    },
    lift: (d: number) => nudge({ z: Math.max(0, part.z + d * snapStep(partDef(part.ref)!)) }),
  };

  function onKeyDown(e: React.KeyboardEvent) {
    if (!part || !act || mode !== "build" || e.ctrlKey || e.metaKey || e.altKey) return;
    // o que está digitando em um campo é do campo
    if ((e.target as HTMLElement).closest("input, textarea, select, [role=tab], [role=radio]")) return;
    const s = snapStep(partDef(part.ref)!) * (e.shiftKey ? 4 : 1);
    const move: Record<string, () => void> = {
      ArrowLeft: () => nudge({ x: part.x - s }),
      ArrowRight: () => nudge({ x: part.x + s }),
      ArrowUp: () => nudge({ y: part.y + s }),
      ArrowDown: () => nudge({ y: part.y - s }),
      PageUp: () => act.lift(e.shiftKey ? 4 : 1),
      PageDown: () => act.lift(e.shiftKey ? -4 : -1),
      r: () => act.turn("yaw"),
      e: act.drop,
      d: () => parts.length < MAX_PARTS && act.copy(),
      Delete: act.remove,
      Backspace: act.remove,
      Escape: () => onSelect(null),
    };
    const go = move[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!go) return;
    e.preventDefault();
    e.stopPropagation();
    go();
  }

  if (mode === "slope")
    return (
      <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <SlopeTest robot={robot} onClose={() => setMode("build")} />
      </section>
    );

  if (mode === "plates") return <PlateEditor robot={robot} selected={selected} onSelect={onSelect} commit={put} onClose={() => setMode("build")} />;

  if (mode === "wires" || mode === "calc")
    return (
      <section aria-label={mode === "wires" ? "Ligar os fios" : "Engenharia"} className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <div className="grid lg:h-[68vh] lg:min-h-[32rem] lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-1">
          <div className="relative h-[40vh] min-h-64 lg:h-full">
            <RobotView3D robot={robot} selected={selected} onSelect={onSelect} beams={false} onBeams={onBeams} />
            <ToolButton className="absolute left-2 top-2" size="sm" icon={<ArrowLeft />} onClick={() => setMode("build")}>
              Voltar às peças
            </ToolButton>
          </div>
          <div className="flex min-h-0 flex-col border-t border-base-300 lg:border-l lg:border-t-0 [&>*]:flex-1">
            {mode === "wires" ? <WiringPanel robot={robot} selected={selected} onSelect={onSelect} commit={commit} /> : <EngineeringPanel robot={robot} commit={(r) => commit(withParts(r, r.parts))} onSelect={onSelect} />}
          </div>
        </div>
      </section>
    );

  const drag = (id: string, q: Partial<RobotPart>) => slide(id, q);
  return (
    <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-base-300 px-3 py-2">
        <ToolButton size="sm" icon={<Wand2 />} onClick={onAuto}>
          Montagem automática
        </ToolButton>
        <ToolButton size="sm" icon={<Ruler />} onClick={() => setMaking("")}>
          Criar peça
        </ToolButton>
        <ToolButton size="sm" icon={<Layers />} title="Desenhar as chapas: contorno, furos, janelas e andares" onClick={() => setMode("plates")}>
          Chapas
        </ToolButton>
        <ToolButton size="sm" icon={<Printer />} disabled={!parts.length} title="Modelo 3D inteiro, corte a laser e impressão 3D" onClick={onExport}>
          Exportar
        </ToolButton>
        {parts.length > 0 && (
          <ToolMenu
            label="Arrumar"
            icon={<RotateCw />}
            items={[
              // só com placa, motor e roda dá para refazer a estrutura
              ...(planFrom(parts)
                ? [
                    {
                      label: "Organizar peças",
                      onSelect: () => {
                        const p = planFrom(parts);
                        if (p) put(assemble(p));
                        onSelect(null);
                      },
                    },
                  ]
                : []),
              { label: "Virar o robô um quarto de volta", onSelect: () => put(turnRobot(parts)) },
            ]}
          />
        )}
        <span className="flex-1" />
        <ToolButton size="sm" icon={<Cable />} disabled={!parts.length} onClick={() => setMode("wires")}>
          Ligar os fios
        </ToolButton>
        <ToolButton size="sm" icon={<Calculator />} disabled={!parts.length} onClick={() => setMode("calc")}>
          Engenharia
        </ToolButton>
        <ToolButton size="sm" icon={<Mountain />} title="Testar o robô na rampa" onClick={() => setMode("slope")}>
          Rampa
        </ToolButton>
        <ToolButton
          size="sm"
          icon={<ListOrdered />}
          active={mode === "steps"}
          aria-pressed={mode === "steps"}
          disabled={!steps.length}
          onClick={() => {
            onSelect(null);
            setStep(0);
            setMode(mode === "steps" ? "build" : "steps");
          }}
        >
          Passo a passo
        </ToolButton>
        <ToolButton size="sm" icon={<ListChecks />} disabled={!parts.length} onClick={() => setList(true)}>
          Lista de peças
        </ToolButton>
        <Segmented
          label="Vista da bancada"
          value={plan}
          onChange={setPlan}
          options={[
            { value: "3d", label: "3D" },
            { value: "2d", label: "Planta" },
          ]}
        />
      </div>

      <div
        role="application"
        tabIndex={0}
        aria-label="Bancada. Com uma peça selecionada: setas movem, Page Up e Page Down sobem e descem, R gira, E encaixa, D duplica e Delete exclui."
        className="relative outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        onKeyDown={onKeyDown}
      >
        <div className="h-[50vh] min-h-80 md:h-[56vh]">
          {plan === "3d" || mode === "steps" ? (
            <RobotView3D
              robot={shown}
              selected={mode === "steps" ? (now?.ids ?? null) : selected}
              onSelect={mode === "steps" ? () => {} : onSelect}
              beams={beams && mode === "build"}
              onBeams={onBeams}
              {...(mode === "build" ? { onMoveStart: checkpoint, onMove: drag } : {})}
            />
          ) : (
            <PartsPlan2D robot={robot} selected={selected} onSelect={onSelect} onMoveStart={checkpoint} onMove={drag} />
          )}
        </div>
        {mode === "build" && (part && act ? (
          <>
            <div className="absolute left-2 top-2 flex flex-col gap-1 rounded-md border border-base-300 bg-base-100 p-1" role="toolbar" aria-label="Peça selecionada" aria-orientation="vertical">
              <IconButton label="Girar (R)" icon={<RotateCw />} onClick={() => act.turn("yaw")} />
              <IconButton label="Subir (Page Up)" icon={<ArrowUp />} onClick={() => act.lift(1)} />
              <IconButton label="Descer (Page Down)" icon={<ArrowDown />} onClick={() => act.lift(-1)} />
              <IconButton label="Encaixar no que está embaixo (E)" icon={<ArrowDownToLine />} onClick={act.drop} />
              <IconButton label="Duplicar (D)" icon={<Copy />} disabled={parts.length >= MAX_PARTS} onClick={act.copy} />
              <IconButton label="Criar igual do outro lado" icon={<FlipHorizontal2 />} disabled={parts.length >= MAX_PARTS || part.x === 0 || !!twinOf(parts, part)} onClick={act.mirror} />
              <IconButton label="Excluir (Delete)" icon={<Trash2 />} variant="danger" onClick={act.remove} />
            </div>
            <PartCard key={part.id} part={part} paired={both && !!twinOf(parts, part)} onChange={(q) => slide(part.id, q)} onTurn={act.turn} onMeasure={isPlateRef(part.ref) ? () => setMode("plates") : isCustom(part.ref) ? () => setMaking(part.ref) : undefined} plate={isPlateRef(part.ref)} checkpoint={checkpoint} onClose={() => onSelect(null)} />
          </>
        ) : (
          <ReadyCard robot={robot} onShow={onSelect} />
        ))}
      </div>

      {mode === "steps" && now ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-base-300 p-3">
          <IconButton label="Passo anterior" icon={<ChevronLeft />} disabled={step === 0} onClick={() => setStep(step - 1)} />
          <Thumb id={now.ref} size={64} />
          <div className="min-w-40 flex-1" aria-live="polite">
            <p className="text-xs text-base-content/60">{`Passo ${step + 1} de ${steps.length}`}</p>
            <p className="font-semibold">{`${now.ids.length > 1 ? `${now.ids.length}× ` : ""}${now.name}`}</p>
          </div>
          <ToolRange className="max-w-xs flex-1" aria-label="Passo" min={0} max={steps.length - 1} value={step} onChange={(e) => setStep(Number(e.target.value))} />
          <ToolButton variant="primary" iconRight={<ChevronRight />} disabled={step >= steps.length - 1} onClick={() => setStep(step + 1)}>
            Próxima
          </ToolButton>
          <ToolButton onClick={() => setMode("build")}>Fechar</ToolButton>
        </div>
      ) : (
        <PartsTray
          parts={parts}
          both={both}
          onBoth={setBoth}
          onCreate={() => setMaking("")}
          onAdd={(ref, name) => {
            const next = addPart(parts, ref, both);
            if (!next) return;
            put(name ? next.parts.map((p, i) => (i >= parts.length ? { ...p, name } : p)) : next.parts);
            onSelect(next.id);
          }}
        />
      )}

      {making !== null && (
        <CreatePartDialog
          key={making}
          initial={making || null}
          onClose={() => setMaking(null)}
          onUse={(ref, name) => {
            if (making && part) put(changePart(parts, part.id, { ref, ...(name ? { name } : {}) }, both).map((p) => (both && twinOf(parts, part)?.id === p.id ? { ...p, ref } : p)));
            else {
              const next = addPart(parts, ref, both);
              if (next) {
                put(name ? next.parts.map((p, i) => (i >= parts.length ? { ...p, name } : p)) : next.parts);
                onSelect(next.id);
              }
            }
            setMaking(null);
          }}
        />
      )}
      <PartsListDialog
        open={list}
        robot={robot}
        onClose={() => setList(false)}
        onShow={(id) => {
          setList(false);
          setMode("build");
          onSelect(id);
        }}
      />
    </section>
  );
}

const panel = "border-base-300 bg-base-100 max-md:border-t md:absolute md:right-2 md:top-2 md:max-h-[calc(100%-1rem)] md:w-64 md:overflow-auto md:rounded-md md:border";

function ReadyCard({ robot, onShow }: { robot: RobotSpec; onShow: (id: string) => void }) {
  const [open, setOpen] = useState(true);
  const items = useMemo(() => readiness(robot), [robot]);
  const left = items.filter((i) => !i.ok).length;
  return (
    <div className={panel}>
      <button type="button" aria-expanded={open} className="flex w-full items-start gap-2 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" onClick={() => setOpen(!open)}>
        <span className="flex-1" role="status">
          <span className={`block font-bold ${left ? "" : "text-success"}`}>{left ? `Falta${left > 1 ? "m" : ""} ${left} ${left > 1 ? "itens" : "item"}` : "Pronto para rodar"}</span>
          <span className="block text-xs text-base-content/60">{`${robot.parts.length} ${robot.parts.length === 1 ? "peça" : "peças"}, ${Math.round(robot.mass)} g`}</span>
        </span>
        <ChevronDown className={`mt-1 size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="px-3 pb-3 text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex gap-2 py-1">
              {i.ok ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-label="Certo" /> : <X className="mt-0.5 size-4 shrink-0 text-error" aria-label="Falta" />}
              <span className="min-w-0">
                {i.label}
                {!i.ok && <span className="block text-xs leading-relaxed text-base-content/65">{i.fix}</span>}
                {!i.ok && i.partId && (
                  <button type="button" className="text-xs font-semibold text-primary underline underline-offset-2" onClick={() => onShow(i.partId!)}>
                    Mostrar a peça
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PartCard({ part, paired, onChange, onTurn, onMeasure, plate, checkpoint, onClose }: { part: RobotPart; paired: boolean; onChange: (q: Partial<RobotPart>) => void; onTurn: (k: "pitch" | "roll") => void; onMeasure?: () => void; plate: boolean; checkpoint: () => void; onClose: () => void }) {
  const d = partDef(part.ref)!;
  const offset = { unit: "mm", min: LIMITS.offset[0], max: LIMITS.offset[1], step: d.system === "lego" ? 4 : 1, digits: 1, onFocus: checkpoint };
  return (
    <div className={`${panel} flex flex-col gap-3 p-3`}>
      <div className="flex gap-2">
        <Thumb id={d.id} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold leading-tight">{part.name || d.name}</h2>
          <p className="text-xs leading-relaxed text-base-content/65">
            {facts(d)}
            {d.note ? `. ${d.note}` : ""}
          </p>
        </div>
        <IconButton size="xs" label="Fechar" icon={<X />} onClick={onClose} />
      </div>
      {paired && <p className="text-xs text-base-content/65">A peça do outro lado muda junto.</p>}
      {onMeasure && (
        <ToolButton size="sm" variant="primary" onClick={onMeasure}>
          {plate ? "Desenhar esta chapa" : "Mudar medidas ou imprimir"}
        </ToolButton>
      )}
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Direita" {...offset} value={part.x} onChange={(x) => onChange({ x })} />
        <NumField label="Frente" {...offset} value={part.y} onChange={(y) => onChange({ y })} />
        <NumField label="Altura" {...offset} min={0} max={LIMITS.sensorZ[1]} value={part.z} onChange={(z) => onChange({ z })} />
        <NumField label="Giro" unit="°" min={0} max={359} step={15} value={part.yaw} onFocus={checkpoint} onChange={(yaw) => onChange({ yaw })} />
      </div>
      <div className="flex gap-1">
        <ToolButton size="xs" title="Vira a frente da peça para baixo" onClick={() => onTurn("pitch")}>
          Tombar para a frente
        </ToolButton>
        <ToolButton size="xs" title="Deita a peça de lado" onClick={() => onTurn("roll")}>
          De lado
        </ToolButton>
      </div>
      {d.colors && d.colors.length > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cores desta peça">
          {d.colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Cor: ${COLOR_NAME[c]}`}
              title={COLOR_NAME[c]}
              aria-pressed={(part.color ?? d.color) === c}
              className="size-6 rounded-full border border-base-content/25 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-1 focus-visible:outline-2 focus-visible:outline-primary"
              style={{ background: c }}
              onClick={() => {
                checkpoint();
                onChange({ color: c === d.color ? null : c });
              }}
            />
          ))}
        </div>
      ) : (
        <ColorField label="Cor" value={part.color ?? d.color} onFocus={checkpoint} onChange={(color) => onChange({ color })} />
      )}
      <TextField label="Nome" value={part.name} placeholder={d.name} onFocus={checkpoint} onChange={(name) => onChange({ name: name.slice(0, 60) })} />
      <p className="text-xs leading-relaxed text-base-content/55 max-md:hidden">Arraste a peça no desenho. Com Shift, ela sobe e desce.</p>
    </div>
  );
}
