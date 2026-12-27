"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { ToolInput, ToolSwitch, ToolTabs } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { GROUP_LABEL, GROUPS, PARTS, SYSTEM_LABEL, type PartDef, type PartGroup, type PartSystem } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { MAX_PARTS } from "@/features/quickbrick/shared/lib/robot-core/spec";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** o que importa saber antes de escolher a peça */
export function facts(d: PartDef): string {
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

export const Thumb = ({ id, size = 40 }: { id: string; size?: number }) => (
  <Image src={`/models/pecas/${id}.webp`} alt="" width={size} height={size} unoptimized className="shrink-0 rounded bg-white object-contain p-0.5" style={{ width: size, height: size }} />
);

/** `kit`: só o que vem no conjunto SPIKE Prime */
type Source = PartSystem | "all" | "kit";

/** Bandeja: um toque põe a peça no robô, já no lugar dela. */
export default function PartsTray({ parts, both, onBoth, onAdd }: { parts: RobotPart[]; both: boolean; onBoth: (v: boolean) => void; onAdd: (id: string) => void }) {
  const [group, setGroup] = useState<PartGroup>("controlador");
  const [system, setSystem] = useState<Source>(() => (parts.some((p) => PARTS.find((d) => d.id === p.ref)?.system === "arduino") ? "arduino" : parts.length ? "lego" : "all"));
  const [query, setQuery] = useState("");
  const strip = useRef<HTMLUListElement>(null);
  const full = parts.length >= MAX_PARTS;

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

  return (
    <section aria-label="Bandeja de peças" className="border-t border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 pt-2">
        <ToolTabs
          label="Tipo de peça"
          className="min-w-0 flex-1 basis-full overflow-x-auto xl:basis-0 [&_[role=tab]]:shrink-0 [&_[role=tab]]:whitespace-nowrap"
          value={query.trim() ? ("" as PartGroup) : group}
          onChange={(g) => {
            setQuery("");
            setGroup(g);
            strip.current?.scrollTo({ left: 0 });
          }}
          tabs={GROUPS.map((g) => ({ value: g, label: GROUP_LABEL[g] }))}
        />
        <ToolSwitch label="Montar dos dois lados" checked={both} onChange={onBoth} />
        <ToolSelectBox className="h-8 w-44 text-xs" aria-label="De qual kit" value={system} onChange={(e) => setSystem(e.target.value as Source)}>
          <option value="all">Todos os kits</option>
          <option value="lego">{SYSTEM_LABEL.lego}</option>
          <option value="kit">Só o SPIKE Prime 45678</option>
          <option value="arduino">{SYSTEM_LABEL.arduino}</option>
        </ToolSelectBox>
        <ToolInput className="w-48" icon={<Search />} aria-label="Buscar peça" placeholder="hub, ultrassom, 32524" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <ul ref={strip} className="flex gap-1 overflow-x-auto px-3 pb-3 pt-2" aria-label="Peças">
        {found.map((d) => {
          const n = used.get(d.id) ?? 0;
          const over = system === "kit" && n > d.kit!;
          return (
            <li key={d.id} className="shrink-0">
              <button
                type="button"
                disabled={full}
                title={`${d.name}: ${facts(d)}${d.note ? `. ${d.note}` : ""}`}
                className="group relative flex h-full w-28 flex-col items-center gap-1 rounded-md px-1.5 py-2 text-center hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                onClick={() => onAdd(d.id)}
              >
                <span className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transform-none">
                  <Thumb id={d.id} size={64} />
                </span>
                <span className="line-clamp-2 text-xs leading-tight">{d.name}</span>
                {(n > 0 || system === "kit") && (
                  <span className={`absolute right-1 top-1 rounded-sm px-1 text-[11px] font-semibold tabular-nums ${over ? "bg-error text-error-content" : "bg-base-300 text-base-content"}`}>
                    {system === "kit" ? `${n}/${d.kit}` : n}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {!found.length && <li className="px-1 py-6 text-sm text-base-content/60">Nenhuma peça com esse nome neste kit.</li>}
      </ul>
      {full && <p className="px-3 pb-2 text-xs text-base-content/60">O limite é de {MAX_PARTS} peças.</p>}
    </section>
  );
}
