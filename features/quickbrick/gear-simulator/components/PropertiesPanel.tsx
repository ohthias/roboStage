"use client";

import { useMemo, useState } from "react";
import { Copy, Crosshair, Link2, Sparkles, Trash2, Unlink, Wand2 } from "lucide-react";
import { InlineAlert, ToolButton, ToolSection, ToolSelect, Segmented } from "@/components/stage";
import { connectGears, fixPhase, neighbors, type ProjectValidation } from "@/features/quickbrick/gear-simulator/lib/graph";
import { MAX_TEETH, MIN_TEETH, PRESSURE_ANGLES, fmt, fmtDeg, gearDimensions, moduleFromSizing, minTeethNoUndercut, moduleSeries, practicalMinTeeth } from "@/features/quickbrick/gear-simulator/lib/math";
import { changeSizingMode } from "@/features/quickbrick/gear-simulator/lib/project";
import { suggestTeethForDiameter } from "@/features/quickbrick/gear-simulator/lib/solver";
import type { Gear, GearProject, SizingMode } from "@/features/quickbrick/gear-simulator/types";
import { BoreEditor } from "./BoreEditor";
import { NumberField, ReadRow } from "./fields";
import type { LearnTopicId } from "../lib/learn";

const SIZING_LABEL: Record<SizingMode, string> = { module: "Módulo", pitch: "Ø primitivo", outside: "Ø externo" };

export function PropertiesPanel({
  project,
  gear,
  validation,
  update,
  onHelp,
  onDuplicate,
  onDelete,
  onFocus,
  notify,
}: {
  project: GearProject;
  gear: Gear | null;
  validation: ProjectValidation;
  update: (fn: (p: GearProject) => GearProject, coalesce?: string) => void;
  onHelp: (t: LearnTopicId) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onFocus: () => void;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  if (!gear) {
    return (
      <div className="space-y-3 p-3 text-[13px] text-base-content/70">
        <p className="font-semibold text-base-content">Nenhuma engrenagem selecionada</p>
        <p>Clique em uma engrenagem no visualizador ou na lista à esquerda para editar as propriedades.</p>
        <FabricationSettings project={project} update={update} onHelp={onHelp} />
      </div>
    );
  }
  return <GearProperties key={gear.id} {...{ project, gear, validation, update, onHelp, onDuplicate, onDelete, onFocus, notify }} />;
}

function GearProperties({
  project,
  gear,
  validation,
  update,
  onHelp,
  onDuplicate,
  onDelete,
  onFocus,
  notify,
}: {
  project: GearProject;
  gear: Gear;
  validation: ProjectValidation;
  update: (fn: (p: GearProject) => GearProject, coalesce?: string) => void;
  onHelp: (t: LearnTopicId) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onFocus: () => void;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const set = (patch: Partial<Gear>, key?: string) => update((p) => ({ ...p, gears: p.gears.map((g) => (g.id === gear.id ? { ...g, ...patch } : g)) }), key ? `${gear.id}:${key}` : undefined);
  const dim = useMemo(() => gearDimensions(gear), [gear]);
  const m = moduleFromSizing(gear.sizing, gear.teeth);
  const issues = validation.issues.filter((i) => i.gearIds?.includes(gear.id));
  const conns = neighbors(project, gear.id);
  const isDriver = project.driverId === gear.id;
  const isOutput = project.outputId === gear.id;
  const [target, setTarget] = useState<string>("");
  const [connType, setConnType] = useState<"mesh" | "shaft">("mesh");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [desired, setDesired] = useState(gear.sizing.mode === "module" ? Math.round(dim.outsideDiameter) : gear.sizing.value);
  const [desiredKind, setDesiredKind] = useState<"pitch" | "outside">("outside");
  const suggestions = useMemo(() => (suggestOpen ? suggestTeethForDiameter(desired, desiredKind, gear.pressureAngle) : []), [suggestOpen, desired, desiredKind, gear.pressureAngle]);

  const others = project.gears.filter((g) => g.id !== gear.id && !conns.some((c) => c.other === g.id));

  return (
    <div className="divide-y divide-base-300">
      <div className="space-y-2 p-3">
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={gear.color}
            onChange={(e) => set({ color: e.target.value }, "color")}
            aria-label="Cor"
            className="size-8 shrink-0 cursor-pointer rounded border border-base-300 bg-base-100 p-0.5"
          />
          <input
            value={gear.name}
            onChange={(e) => set({ name: e.target.value }, "name")}
            aria-label="Nome da engrenagem"
            maxLength={60}
            className="h-8 min-w-0 flex-1 rounded-md border border-base-300 bg-base-100 px-2 text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <ToolButton size="xs" icon={<Crosshair />} onClick={onFocus}>
            Enquadrar
          </ToolButton>
          <ToolButton size="xs" icon={<Copy />} onClick={onDuplicate}>
            Duplicar
          </ToolButton>
          <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={onDelete}>
            Excluir
          </ToolButton>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="space-y-1.5 p-3">
          {issues.map((i, k) => (
            <InlineAlert key={k} type={i.severity === "error" ? "error" : i.severity === "warning" ? "warning" : "info"}>
              <span className="text-[12px]">{i.message}</span>
            </InlineAlert>
          ))}
        </div>
      )}

      <div className="p-3">
        <ToolSection title="Dimensionamento">
          <div className="space-y-1">
            <p className="text-[11px] text-base-content/55">Você controla os dentes e uma medida; o resto é calculado.</p>
            <Segmented
              label="Medida controlada"
              size="xs"
              value={gear.sizing.mode}
              onChange={(mode) => update((p) => ({ ...p, gears: p.gears.map((g) => (g.id === gear.id ? changeSizingMode(g, mode) : g)) }))}
              options={(["module", "pitch", "outside"] as SizingMode[]).map((v) => ({ value: v, label: SIZING_LABEL[v] }))}
            />
          </div>
          <NumberField label="Dentes" value={gear.teeth} integer min={MIN_TEETH} max={MAX_TEETH} step={1} onCommit={(v) => set({ teeth: v }, "teeth")} help="teeth" onHelp={onHelp} />
          <NumberField
            label={SIZING_LABEL[gear.sizing.mode]}
            value={gear.sizing.value}
            min={0.05}
            max={2000}
            step={gear.sizing.mode === "module" ? 0.25 : 1}
            suffix="mm"
            onCommit={(v) => set({ sizing: { ...gear.sizing, value: v } }, "sizing")}
            help={gear.sizing.mode === "module" ? "module" : "diameters"}
            onHelp={onHelp}
            hint={gear.sizing.mode === "module" ? (moduleSeries(m) ? `Padrão ISO 54 (série ${moduleSeries(m)})` : "Fora da série ISO 54") : undefined}
          />
          <div className="grid grid-cols-[7rem_1fr] items-center gap-2 py-1">
            <span className="flex items-center gap-1 text-[12px] text-base-content/70">Ângulo de pressão</span>
            <ToolSelect value={gear.pressureAngle} onChange={(e) => set({ pressureAngle: Number(e.target.value) })} aria-label="Ângulo de pressão">
              {PRESSURE_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {fmtDeg(a)}
                </option>
              ))}
            </ToolSelect>
          </div>
          <div className="rounded-md bg-base-200/60 px-2.5 py-1.5">
            {gear.sizing.mode !== "module" && <ReadRow label="Módulo" value={`${fmt(m, 4)} mm`} help="module" onHelp={onHelp} />}
            {gear.sizing.mode !== "pitch" && <ReadRow label="Ø primitivo" value={`${fmt(dim.pitchDiameter, 3)} mm`} help="diameters" onHelp={onHelp} />}
            {gear.sizing.mode !== "outside" && <ReadRow label="Ø externo" value={`${fmt(dim.pointed ? dim.tipRadius * 2 : dim.outsideDiameter, 3)} mm`} />}
            <ReadRow label="Ø de raiz" value={`${fmt(dim.rootDiameter, 3)} mm`} />
            <ReadRow label="Ø de base" value={`${fmt(dim.baseDiameter, 3)} mm`} />
            <ReadRow label="Adendo / dedendo" value={`${fmt(dim.addendum, 3)} / ${fmt(dim.dedendum, 3)} mm`} />
            <ReadRow label="Passo circular" value={`${fmt(dim.circularPitch, 3)} mm`} />
            <ReadRow label="Mín. de dentes" value={`${practicalMinTeeth(gear.pressureAngle)} prático · ${Math.ceil(minTeethNoUndercut(gear.pressureAngle))} sem rebaixo`} help="undercut" onHelp={onHelp} />
          </div>
          <ToolButton size="xs" variant="ghost" icon={<Wand2 />} onClick={() => setSuggestOpen((v) => !v)} aria-expanded={suggestOpen}>
            Recomendar dentes para um diâmetro
          </ToolButton>
          {suggestOpen && (
            <div className="space-y-2 rounded-md border border-base-300 p-2">
              <Segmented size="xs" value={desiredKind} onChange={setDesiredKind} label="Tipo de diâmetro" options={[{ value: "outside", label: "Ø externo" }, { value: "pitch", label: "Ø primitivo" }]} />
              <NumberField label="Diâmetro desejado" value={desired} min={3} max={2000} step={1} suffix="mm" onCommit={setDesired} />
              <ul className="space-y-0.5" aria-label="Sugestões">
                {suggestions.map((s) => (
                  <li key={`${s.module}-${s.teeth}`}>
                    <button
                      type="button"
                      onClick={() => {
                        set({ teeth: s.teeth, sizing: { mode: "module", value: s.module } });
                        notify(`Aplicado: ${s.teeth} dentes, módulo ${fmt(s.module, 3)}.`, "success");
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[12px] hover:bg-base-content/5 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span>
                        <b>{s.teeth}</b> dentes · m {fmt(s.module, 3)}
                        {s.standard === "II" && <span className="ml-1 text-base-content/50">(série II)</span>}
                        {s.undercut && <span className="ml-1 text-warning">rebaixo</span>}
                      </span>
                      <span className="font-mono tabular-nums text-base-content/60">
                        Ø{fmt(s.diameter, 2)} ({s.delta >= 0 ? "+" : ""}
                        {fmt(s.delta, 2)})
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-base-content/50">Nada muda até você escolher uma opção.</p>
            </div>
          )}
        </ToolSection>
      </div>

      <div className="p-3">
        <ToolSection title="Corpo e eixo">
          <NumberField label="Espessura" value={gear.thickness} min={0.5} max={500} step={0.5} suffix="mm" onCommit={(v) => set({ thickness: v }, "thickness")} />
          <BoreEditor gearId={gear.id} bore={gear.bore} clearance={project.fabrication.boreClearance} dims={dim} onChange={(bore, key) => set({ bore }, key)} />
          <p className="text-[11px] text-base-content/50">+ {fmt(project.fabrication.boreClearance)} mm de folga de fabricação no furo (ajuste em Fabricação).</p>
          <NumberField label="Folga entre dentes" value={gear.backlash} min={0} max={5} step={0.05} suffix="mm" onCommit={(v) => set({ backlash: v }, "backlash")} help="backlash" onHelp={onHelp} />
        </ToolSection>
      </div>

      <div className="p-3">
        <ToolSection title="Posição">
          <NumberField label="X" value={gear.x} step={1} suffix="mm" onCommit={(v) => set({ x: v }, "x")} />
          <NumberField label="Y" value={gear.y} step={1} suffix="mm" onCommit={(v) => set({ y: v }, "y")} />
          <NumberField label="Z (altura)" value={gear.z} step={1} suffix="mm" onCommit={(v) => set({ z: v }, "z")} />
          <NumberField label="Rotação inicial" value={gear.rotation} step={1} suffix="°" onCommit={(v) => set({ rotation: v }, "rotation")} />
          <p className="text-[11px] text-base-content/50">Arraste no visualizador; setas movem 1 mm (Shift: 10 mm). Peças conectadas mantêm o engrenamento.</p>
        </ToolSection>
      </div>

      <div className="p-3">
        <ToolSection title="Transmissão">
          <div className="flex flex-wrap gap-1">
            <ToolButton size="xs" active={isDriver} onClick={() => update((p) => ({ ...p, driverId: isDriver ? null : gear.id, outputId: p.outputId === gear.id ? null : p.outputId }))}>
              {isDriver ? "É a motora" : "Definir como motora"}
            </ToolButton>
            <ToolButton size="xs" active={isOutput} disabled={isDriver} onClick={() => update((p) => ({ ...p, outputId: isOutput ? null : gear.id }))}>
              {isOutput ? "É a saída" : "Definir como saída"}
            </ToolButton>
          </div>
          {isDriver && <NumberField label="Velocidade de entrada" value={gear.inputRpm} min={0} max={10000} step={5} suffix="RPM" onCommit={(v) => set({ inputRpm: v }, "rpm")} />}

          {conns.length > 0 && (
            <ul className="space-y-1" aria-label="Conexões">
              {conns.map(({ c, other }) => {
                const o = project.gears.find((g) => g.id === other);
                const st = validation.byConnection.get(c.id);
                return (
                  <li key={c.id} className="flex items-center gap-1.5 rounded-md border border-base-300 px-2 py-1 text-[12px]">
                    <span className={`size-2 shrink-0 rounded-full ${st?.ok ? "bg-success" : "bg-error"}`} aria-label={st?.ok ? "válida" : "inválida"} />
                    <span className="min-w-0 flex-1 truncate">
                      {c.type === "mesh" ? "Engrena com" : "Mesmo eixo de"} <b>{o?.name}</b>
                    </span>
                    {st?.issues.some((i) => i.code === "phase") && (
                      <ToolButton size="xs" variant="ghost" onClick={() => update((p) => fixPhase(p, c))}>
                        Ajustar fase
                      </ToolButton>
                    )}
                    <button type="button" className="rounded p-1 text-base-content/50 hover:bg-error/10 hover:text-error" aria-label={`Desconectar ${o?.name}`} title="Desconectar" onClick={() => update((p) => ({ ...p, connections: p.connections.filter((x) => x.id !== c.id) }))}>
                      <Unlink size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {others.length > 0 && (
            <div className="space-y-1.5 rounded-md border border-dashed border-base-300 p-2">
              <p className="text-[11px] font-semibold text-base-content/60">Nova conexão</p>
              <Segmented size="xs" value={connType} onChange={setConnType} label="Tipo de conexão" options={[{ value: "mesh", label: "Engrenar" }, { value: "shaft", label: "Mesmo eixo" }]} />
              <div className="flex gap-1">
                <ToolSelect value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Engrenagem a conectar" className="min-w-0">
                  <option value="">Escolha…</option>
                  {others.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </ToolSelect>
                <ToolButton
                  size="sm"
                  variant="primary"
                  icon={<Link2 />}
                  disabled={!target}
                  onClick={() => {
                    const r = connectGears(project, gear.id, target, connType);
                    if (r.error) return notify(r.error, "error");
                    update(() => r.project);
                    notify(r.message, "success");
                    setTarget("");
                  }}
                >
                  Conectar
                </ToolButton>
              </div>
            </div>
          )}
        </ToolSection>
      </div>
      <div className="p-3">
        <button type="button" onClick={() => onHelp("gear")} className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
          <Sparkles size={12} /> Aprender sobre engrenagens
        </button>
      </div>
    </div>
  );
}

function FabricationSettings({ project, update, onHelp }: { project: GearProject; update: (fn: (p: GearProject) => GearProject, coalesce?: string) => void; onHelp: (t: LearnTopicId) => void }) {
  const f = project.fabrication;
  const set = (patch: Partial<GearProject["fabrication"]>, key: string) => update((p) => ({ ...p, fabrication: { ...p.fabrication, ...patch } }), `fab:${key}`);
  return (
    <div className="space-y-1 border-t border-base-300 pt-3">
      <ToolSection title="Fabricação (projeto)">
        <div className="grid grid-cols-[7rem_1fr] items-center gap-2 py-1">
          <span className="text-[12px] text-base-content/70">Resolução</span>
          <Segmented
            size="xs"
            label="Resolução geométrica"
            value={f.resolution}
            onChange={(v) => set({ resolution: v }, "res")}
            options={[
              { value: "draft", label: "Rascunho" },
              { value: "normal", label: "Normal" },
              { value: "fine", label: "Fina" },
            ]}
          />
        </div>
        <NumberField label="Folga do furo" value={f.boreClearance} min={0} max={2} step={0.05} suffix="mm" onCommit={(v) => set({ boreClearance: v }, "bore")} help="backlash" onHelp={onHelp} />
        <NumberField label="Mesa (largura)" value={f.bedWidth} min={20} max={2000} step={10} suffix="mm" onCommit={(v) => set({ bedWidth: v }, "bw")} />
        <NumberField label="Mesa (profund.)" value={f.bedDepth} min={20} max={2000} step={10} suffix="mm" onCommit={(v) => set({ bedDepth: v }, "bd")} />
        <NumberField label="Espaço entre peças" value={f.bedSpacing} min={0} max={50} step={1} suffix="mm" onCommit={(v) => set({ bedSpacing: v }, "bs")} />
        <p className="text-[11px] text-base-content/50">A resolução e a folga valem para o visualizador e para o STL: o que você vê é o que exporta.</p>
      </ToolSection>
    </div>
  );
}
