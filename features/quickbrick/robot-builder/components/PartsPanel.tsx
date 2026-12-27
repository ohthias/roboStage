"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowDownToLine, Copy, FlipHorizontal2, Plus, RotateCw, Search, Trash2, Wand2 } from "lucide-react";
import { Segmented, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { ColorField, NumField, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { assemble, dropPart, KITS, newPart, planFrom, withParts, type Goal, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { GROUP_LABEL, GROUPS, PARTS, partDef, SYSTEM_LABEL, type PartDef, type PartGroup, type PartSystem } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { COLOR_NAME } from "@/features/quickbrick/shared/lib/robot-core/lego-parts";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { LIMITS, MAX_PARTS } from "@/features/quickbrick/shared/lib/robot-core/spec";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** o que importa saber antes de escolher a peça */
function facts(d: PartDef): string {
  const out: string[] = [];
  if (d.motor) out.push(`${d.motor.rpm} rpm`, `${num(d.motor.torque)} N·cm`);
  if (d.wheel) out.push(`${num(d.wheel.diameter)} mm`);
  if (d.sensor?.range) out.push(`até ${num(d.sensor.range / 10)} cm`);
  if (d.sensor?.best) out.push(`lê bem de ${d.sensor.best[0]} a ${d.sensor.best[1]} mm`);
  if (d.controller && d.bus !== "pinos") out.push(d.controller.shared ? `${d.controller.motors} portas` : `${d.controller.motors} + ${d.controller.sensors} portas`);
  if (d.driver) out.push(`${d.driver.channels} canais`);
  if (d.battery && !d.controller) out.push(`${num(d.battery.volts)} V`);
  if (!out.length) out.push(d.size.map(num).join(" × ") + " mm");
  if (d.design && d.group === "technic") out.push(`nº ${d.design}`);
  return `${out.join(", ")}, ${num(d.mass)} g`;
}

const Thumb = ({ id }: { id: string }) => <Image src={`/models/pecas/${id}.webp`} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 rounded bg-white object-contain p-0.5" />;

/** `kit`: só o que vem no conjunto SPIKE Prime */
type Source = PartSystem | "all" | "kit";

export function PartsPanel({
  robot,
  selected,
  onSelect,
  live,
  commit,
  checkpoint,
  onAuto,
  onArrange,
}: {
  robot: RobotSpec;
  selected: string | null;
  onSelect: (id: string | null) => void;
  live: (r: RobotSpec) => void;
  commit: (r: RobotSpec) => void;
  checkpoint: () => void;
  /** abre a montagem automática */
  onAuto: () => void;
  onArrange: () => void;
}) {
  const [group, setGroup] = useState<PartGroup>("controlador");
  const [system, setSystem] = useState<Source>("all");
  const [query, setQuery] = useState("");
  const { parts } = robot;
  const full = parts.length >= MAX_PARTS;
  const part = parts.find((p) => p.id === selected);

  const found = useMemo(() => {
    const q = plain(query.trim());
    const from = (d: PartDef) => (system === "kit" ? !!d.kit : system === "all" || d.system === system || d.system === "geral");
    return PARTS.filter((d) => (q ? plain(`${d.name} ${d.design ?? ""} ${d.note ?? ""}`).includes(q) : d.group === group) && from(d));
  }, [query, group, system]);

  const used = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of parts) n.set(p.ref, (n.get(p.ref) ?? 0) + 1);
    return n;
  }, [parts]);

  const set = (list: RobotPart[]) => commit(withParts(robot, list));
  function add(d: PartDef) {
    const next = dropPart(parts, newPart(d.id));
    set([...parts, next]);
    onSelect(next.id);
  }

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex gap-1">
          <ToolButton size="xs" variant="primary" icon={<Wand2 />} onClick={onAuto}>
            Montagem automática
          </ToolButton>
          <ToolButton size="xs" disabled={!planFrom(parts)} title="Põe as peças que você escolheu no lugar e refaz a estrutura. Precisa de placa, motor e roda." onClick={onArrange}>
            Organizar peças
          </ToolButton>
        </div>
      </section>

      {part ? (
        <PartEditor key={part.id} robot={robot} part={part} live={live} set={set} checkpoint={checkpoint} onSelect={onSelect} full={full} />
      ) : (
        <p className="text-xs leading-relaxed text-base-content/60">Clique em uma peça no desenho para mover, girar ou excluir.</p>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-bold">Adicionar peça</h2>
        <ToolInput icon={<Search />} aria-label="Buscar peça" placeholder="Buscar: hub, ultrassom, 32524…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <ToolSelectBox className="h-8 w-full text-xs" aria-label="Tipo de peça" value={group} disabled={!!query.trim()} onChange={(e) => setGroup(e.target.value as PartGroup)}>
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {GROUP_LABEL[g]}
              </option>
            ))}
          </ToolSelectBox>
          <ToolSelectBox className="h-8 w-full text-xs" aria-label="Sistema" value={system} onChange={(e) => setSystem(e.target.value as Source)}>
            <option value="all">Todos os sistemas</option>
            <option value="lego">{SYSTEM_LABEL.lego}</option>
            <option value="kit">SPIKE Prime 45678</option>
            <option value="arduino">{SYSTEM_LABEL.arduino}</option>
          </ToolSelectBox>
        </div>
        <ul className="max-h-96 overflow-auto rounded-md border border-base-300" aria-label="Peças do catálogo">
          {found.map((d) => (
            <li key={d.id} className="border-b border-base-300/70 last:border-0">
              <button
                type="button"
                disabled={full}
                title={d.note}
                className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                onClick={() => add(d)}
              >
                <Thumb id={d.id} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{d.name}</span>
                  <span className="block truncate text-[11px] text-base-content/60">{facts(d)}</span>
                  {system === "kit" && <span className={`block text-[11px] ${(used.get(d.id) ?? 0) > d.kit! ? "font-semibold text-error" : "text-base-content/60"}`}>{`${used.get(d.id) ?? 0} de ${d.kit} usadas`}</span>}
                </span>
                <Plus className="size-3.5 shrink-0 text-base-content/50" />
              </button>
            </li>
          ))}
          {!found.length && <li className="p-3 text-xs text-base-content/60">Nenhuma peça com esse nome.</li>}
        </ul>
        {full && <p className="text-xs text-base-content/60">O limite é de {MAX_PARTS} peças.</p>}
      </section>

      <PartList parts={parts} selected={selected} onSelect={onSelect} />
      <p className="text-[11px] leading-relaxed text-base-content/55">
        Medidas das fichas dos fabricantes; as de peças vendidas por várias marcas são aproximadas, então confira a sua. Formas das peças LEGO: biblioteca LDraw.org, CC BY 2.0. LEGO®, SPIKE™ e MINDSTORMS® são marcas do LEGO Group, que não patrocina nem apoia este site.
      </p>
    </>
  );
}

function PartList({ parts, selected, onSelect }: { parts: RobotPart[]; selected: string | null; onSelect: (id: string) => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, RobotPart[]>();
    for (const p of parts) m.set(p.ref, [...(m.get(p.ref) ?? []), p]);
    return [...m];
  }, [parts]);
  if (!parts.length) return <ToolEmpty title="Nenhuma peça ainda" description="Comece por uma placa ou hub, ou use a montagem automática." />;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-bold">{`Lista de peças (${parts.length})`}</h2>
      <ul className="max-h-56 overflow-auto rounded-md border border-base-300">
        {groups.map(([ref, list]) => {
          const on = list.findIndex((p) => p.id === selected);
          return (
            <li key={ref} className="border-b border-base-300/70 last:border-0">
              <button
                type="button"
                aria-pressed={on >= 0}
                title={list.length > 1 ? "Clique de novo para passar para a próxima igual" : undefined}
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${on >= 0 ? "bg-primary/10 font-semibold" : ""}`}
                onClick={() => onSelect(list[(on + 1) % list.length].id)}
              >
                <span className="flex-1 truncate">{partDef(ref)!.name}</span>
                <ToolBadge>{`${list.length}×`}</ToolBadge>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PartEditor({
  robot,
  part,
  live,
  set,
  checkpoint,
  onSelect,
  full,
}: {
  robot: RobotSpec;
  part: RobotPart;
  live: (r: RobotSpec) => void;
  set: (list: RobotPart[]) => void;
  checkpoint: () => void;
  onSelect: (id: string | null) => void;
  full: boolean;
}) {
  const d = partDef(part.ref)!;
  const swap = (q: Partial<RobotPart>) => robot.parts.map((p) => (p.id === part.id ? { ...p, ...q } : p));
  const patch = (q: Partial<RobotPart>) => live(withParts(robot, swap(q)));
  const offset = { unit: "mm", min: LIMITS.offset[0], max: LIMITS.offset[1], step: d.system === "lego" ? 4 : 1, digits: 1, onFocus: checkpoint };
  const turn = (k: "yaw" | "pitch" | "roll") => set(swap({ [k]: (part[k] + 90) % 360 }));
  return (
    <section className="flex flex-col gap-2 rounded-md border border-primary/40 bg-primary/5 p-2">
      <div className="flex gap-2">
        <Thumb id={d.id} />
        <div className="min-w-0">
          <h2 className="text-xs font-bold">{part.name || d.name}</h2>
          <p className="text-[11px] leading-relaxed text-base-content/65">
            {facts(d)}
            {d.note ? `. ${d.note}` : ""}
          </p>
        </div>
      </div>
      <TextField label="Nome" value={part.name} placeholder={d.name} onFocus={checkpoint} onChange={(name) => patch({ name: name.slice(0, 60) })} />
      <div className="grid grid-cols-3 gap-2">
        <NumField label="Direita" {...offset} value={part.x} onChange={(x) => patch({ x })} />
        <NumField label="Frente" {...offset} value={part.y} onChange={(y) => patch({ y })} />
        <NumField label="Altura" {...offset} min={0} max={LIMITS.sensorZ[1]} value={part.z} onChange={(z) => patch({ z })} />
        <NumField label="Giro" unit="°" min={0} max={359} step={15} value={part.yaw} onFocus={checkpoint} onChange={(yaw) => patch({ yaw })} />
        <ColorField label="Cor" value={part.color ?? d.color} onFocus={checkpoint} onChange={(color) => patch({ color })} />
      </div>
      {d.colors && d.colors.length > 1 && (
        <div className="flex items-center gap-1.5" role="group" aria-label="Cores desta peça">
          {d.colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Cor: ${COLOR_NAME[c]}`}
              title={COLOR_NAME[c]}
              aria-pressed={(part.color ?? d.color) === c}
              className="size-6 rounded-full border border-base-content/25 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-1 focus-visible:outline-2 focus-visible:outline-primary"
              style={{ background: c }}
              onClick={() => set(swap({ color: c === d.color ? null : c }))}
            />
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        <ToolButton size="xs" icon={<RotateCw />} onClick={() => turn("yaw")}>
          Girar
        </ToolButton>
        <ToolButton size="xs" title="Vira a frente da peça para baixo" onClick={() => turn("pitch")}>
          Tombar para a frente
        </ToolButton>
        <ToolButton size="xs" title="Deita a peça de lado" onClick={() => turn("roll")}>
          Tombar de lado
        </ToolButton>
        <ToolButton size="xs" icon={<ArrowDownToLine />} title="Desce ou sobe a peça até apoiar no que está embaixo dela" onClick={() => set(robot.parts.map((p) => (p.id === part.id ? dropPart(robot.parts, p) : p)))}>
          Encaixar
        </ToolButton>
        <ToolButton
          size="xs"
          icon={<Copy />}
          disabled={full}
          onClick={() => {
            const { id: _id, ...rest } = part;
            const twin = newPart(part.ref, { ...rest, x: part.x + (d.system === "lego" ? 8 : 10) });
            set([...robot.parts, twin]);
            onSelect(twin.id);
          }}
        >
          Duplicar
        </ToolButton>
        <ToolButton
          size="xs"
          icon={<FlipHorizontal2 />}
          disabled={full || part.x === 0}
          title="Cria uma igual do outro lado do robô"
          onClick={() => {
            const { id: _id, ...rest } = part;
            const twin = newPart(part.ref, { ...rest, x: -part.x, yaw: (360 - part.yaw) % 360, roll: (360 - part.roll) % 360 });
            set([...robot.parts, twin]);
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
            set(robot.parts.filter((p) => p.id !== part.id));
            onSelect(null);
          }}
        >
          Excluir
        </ToolButton>
      </div>
    </section>
  );
}

/** escolhe o kit e o objetivo; o site monta um robô completo, com estrutura */
export function AutoBuildDialog({ open, onClose, onBuild }: { open: boolean; onClose: () => void; onBuild: (parts: RobotPart[], name: string) => void }) {
  const [kit, setKit] = useState<KitId>("spike");
  const [goal, setGoal] = useState<Goal>("linha");
  const plan = KITS[kit].plan(goal);
  const main = [plan.controller, plan.motor, plan.wheel, plan.driver, plan.battery, plan.gripper, ...plan.sensors].flatMap((id) => (id ? [partDef(id)!.name] : []));
  const count = new Map<string, number>();
  for (const n of main) count.set(n, (count.get(n) ?? 0) + 1);
  count.set(partDef(plan.motor)!.name, plan.wheels);
  count.set(partDef(plan.wheel)!.name, plan.wheels);
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title="Montagem automática"
      description="Escolha o kit e para que serve o robô. Depois dá para trocar, mover ou tirar qualquer peça."
      size="md"
      footer={
        <>
          <ToolButton onClick={onClose}>Cancelar</ToolButton>
          <ToolButton variant="primary" icon={<Wand2 />} onClick={() => onBuild(assemble(plan), `${KITS[kit].label}: ${goal === "linha" ? "linha" : "resgate"}`)}>
            Montar
          </ToolButton>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <Segmented<Goal>
          label="Objetivo"
          value={goal}
          onChange={setGoal}
          options={[
            { value: "linha", label: "Seguir linha" },
            { value: "resgate", label: "Resgate completo" },
          ]}
        />
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(KITS) as KitId[]).map((k) => (
            <li key={k}>
              <button
                type="button"
                aria-pressed={k === kit}
                className={`h-full w-full rounded-lg border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-primary ${k === kit ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary/50"}`}
                onClick={() => setKit(k)}
              >
                <span className="block text-sm font-semibold">{KITS[k].label}</span>
                <span className="block text-xs text-base-content/60">{KITS[k].description}</span>
              </button>
            </li>
          ))}
        </ul>
        <div>
          <h3 className="mb-1 text-xs font-bold">O que você vai precisar</h3>
          <ul className="grid gap-x-4 text-xs sm:grid-cols-2">
            {[...count].map(([name, n]) => (
              <li key={name} className="flex justify-between gap-2 border-b border-base-300/60 py-1">
                <span className="truncate">{name}</span>
                <span className="tabular-nums">{`${n}×`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-base-content/55">Mais a estrutura: {KITS[kit].system === "lego" ? "quadro, vigas e eixos Technic" : "chapas de acrílico e espaçadores"}.</p>
        </div>
      </div>
    </ToolDialog>
  );
}
