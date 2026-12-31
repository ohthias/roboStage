"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { ToolButton, ToolInput, ToolSwitch, ToolTabs } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { GROUP_LABEL, GROUPS, partDef, PARTS, SYSTEM_LABEL, type PartDef, type PartGroup, type PartSystem } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { PLATE_PREFIX, readCustom } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { listMyParts, ROBOTS_CHANGED, type MyPart } from "@/features/quickbrick/shared/lib/robot-core/library";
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
  if (d.gripper) out.push(`abre ${num(d.gripper.opening)} mm`, d.gripper.capacity > 1 ? `leva ${d.gripper.capacity}` : "leva 1");
  if (d.driver) out.push(`${d.driver.channels} canais`);
  if (d.battery && !d.controller) out.push(`${num(d.battery.volts)} V`);
  if (!out.length) out.push(d.size.map(num).join(" × ") + " mm");
  if (d.design && d.group === "technic") out.push(`nº ${d.design}`);
  return `${out.join(", ")}, ${num(d.mass)} g`;
}

/** peça própria não tem foto: o desenho diz o tipo */
const SHAPE: Record<string, string> = {
  garra: "M12 4v6M7 10h10M7 10c-4 3-4 7 1 10M17 10c4 3 4 7-1 10",
  pa: "M4 6v7c0 4 3 5 7 5h9M4 6l12 3 4 9",
  base: "M6 3h12v5h-3v8h3v5H6v-5h3V8H6zM12 6h.01M12 18h.01",
  disco: "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7h.01M12 17h.01M7 12h.01M17 12h.01",
  metal: "M5 4h3v13h12v3H5zM6.5 9h.01",
  servo: "M4 5h16v11H4zM8 8h8v5H8zM4 16v3h16v-3",
  chapa: "M4 6h16v12H4zM8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01",
  canto: "M6 4v14h14M6 4h3v11h11v3",
  sonar: "M3 6h18v9H3zM8.5 10.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15.5 10.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 15v4h12v-4",
  motor: "M5 5h14M12 5v14M8 9h.01M8 15h.01M5 19h14",
  viga: "M6 9h12a3 3 0 0 1 0 6H6a3 3 0 0 1 0-6M6 12h.01M10 12h.01M14 12h.01M18 12h.01",
  roda: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  engrenagem: "M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
  espacador: "M8 6v12M16 6v12M8 6a4 2 0 1 0 8 0a4 2 0 1 0-8 0M8 18a4 2 0 0 0 8 0",
  caixa: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
};
export function Thumb({ id, size = 40 }: { id: string; size?: number }) {
  const kind = id.startsWith(PLATE_PREFIX) ? "base" : readCustom(id)?.kind.id;
  if (kind)
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="shrink-0 rounded bg-white p-1 text-[#c2491a]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d={SHAPE[kind]} />
      </svg>
    );
  return <Photo id={id} size={size} />;
}
const Photo = ({ id, size }: { id: string; size: number }) => (
  <Image src={`/models/pecas/${id}.webp`} alt="" width={size} height={size} unoptimized className="shrink-0 rounded bg-white object-contain p-0.5" style={{ width: size, height: size }} />
);

/** `kit`: só o que vem no conjunto SPIKE Prime */
type Source = PartSystem | "all" | "kit";

/** Bandeja: um toque põe a peça no robô, já no lugar dela. */
export default function PartsTray({ parts, both, onBoth, onAdd, onCreate }: { parts: RobotPart[]; both: boolean; onBoth: (v: boolean) => void; onAdd: (id: string, name?: string) => void; onCreate: () => void }) {
  const [group, setGroup] = useState<PartGroup | "mine">("controlador");
  const [system, setSystem] = useState<Source>(() => (parts.some((p) => PARTS.find((d) => d.id === p.ref)?.system === "arduino") ? "arduino" : parts.length ? "lego" : "all"));
  const [query, setQuery] = useState("");
  const strip = useRef<HTMLUListElement>(null);
  const full = parts.length >= MAX_PARTS;

  const [mine, setMine] = useState<MyPart[]>([]);
  useEffect(() => {
    const read = () => void listMyParts().then(setMine, () => setMine([]));
    read();
    window.addEventListener(ROBOTS_CHANGED, read);
    return () => window.removeEventListener(ROBOTS_CHANGED, read);
  }, []);
  const own = group === "mine" && !query.trim();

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
          value={query.trim() ? ("" as PartGroup | "mine") : group}
          onChange={(g) => {
            setQuery("");
            setGroup(g);
            strip.current?.scrollTo({ left: 0 });
          }}
          tabs={[...GROUPS.map((g) => ({ value: g as PartGroup | "mine", label: GROUP_LABEL[g] })), { value: "mine", label: "Minhas peças" }]}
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
        {own && (
          <li className="flex shrink-0 items-center pr-2">
            <ToolButton variant="primary" icon={<Plus />} disabled={full} onClick={onCreate}>
              Criar peça
            </ToolButton>
          </li>
        )}
        {own &&
          mine.map((m) => (
            <li key={m.id} className="shrink-0">
              <button type="button" disabled={full} title={`${m.name}: ${facts(partDef(m.ref)!)}`} className="flex h-full w-28 flex-col items-center gap-1 rounded-md px-1.5 py-2 text-center hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-50" onClick={() => onAdd(m.ref, m.name)}>
                <Thumb id={m.ref} size={64} />
                <span className="line-clamp-2 text-xs leading-tight">{m.name}</span>
              </button>
            </li>
          ))}
        {own && !mine.length && <li className="flex items-center text-sm text-base-content/70">Garra, chapa, suporte, roda, engrenagem: escolha as medidas e imprima.</li>}
        {!own && found.map((d) => {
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
        {!own && !found.length && <li className="px-1 py-6 text-sm text-base-content/60">Nenhuma peça com esse nome neste kit.</li>}
      </ul>
      {full && <p className="px-3 pb-2 text-xs text-base-content/60">O limite é de {MAX_PARTS} peças.</p>}
    </section>
  );
}
