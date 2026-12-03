"use client";

import { useState } from "react";
import { Lock, LockOpen, Minus, Plus, Wand2 } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, ToolSelect, ToolSwitch } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import { connectGears, defaultOutput } from "@/features/quickbrick/gear-simulator/lib/graph";
import { PRESSURE_ANGLES, STANDARD_MODULES, fmt, fmtDeg, fmtRatio, gearDimensions, minWall } from "@/features/quickbrick/gear-simulator/lib/math";
import { createGear, freeSpot } from "@/features/quickbrick/gear-simulator/lib/project";
import { solveGearSet, type DiameterKind, type SolverResult, type SolverSolution } from "@/features/quickbrick/gear-simulator/lib/solver";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";

interface Row {
  diameter: string;
  kind: DiameterKind;
  teeth: string;
  lockTeeth: boolean;
  lockDiameter: boolean;
}

const emptyRow = (): Row => ({ diameter: "", kind: "pitch", teeth: "", lockTeeth: false, lockDiameter: false });
const num = (s: string) => {
  const v = Number(s.replace(",", "."));
  return s.trim() && Number.isFinite(v) && v > 0 ? v : null;
};

export function AssistantDialog({ open, onClose, project, onApply }: { open: boolean; onClose: () => void; project: GearProject; onApply: (p: GearProject, newIds: string[], message: string) => void }) {
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow(), diameter: "30" }, { ...emptyRow(), diameter: "60" }]);
  const [ratio, setRatio] = useState("");
  const [distance, setDistance] = useState("");
  const [lockDistance, setLockDistance] = useState(false);
  const [pressure, setPressure] = useState(20);
  const [module, setModule] = useState("");
  const [allowNonStd, setAllowNonStd] = useState(false);
  const [avoidUndercut, setAvoidUndercut] = useState(true);
  const [thickness, setThickness] = useState("6");
  const [result, setResult] = useState<SolverResult | null>(null);

  const setRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const run = () => {
    const res = solveGearSet({
      gears: rows.map((r) => ({
        diameter: num(r.diameter),
        diameterKind: r.kind,
        lockedTeeth: r.lockTeeth ? num(r.teeth) : null,
        lockDiameter: r.lockDiameter,
      })),
      ratio: num(ratio),
      centerDistance: rows.length === 2 ? num(distance) : null,
      lockCenterDistance: lockDistance,
      pressureAngle: pressure,
      lockedModule: num(module),
      allowNonStandard: allowNonStd,
      avoidUndercut,
    });
    setResult(res);
  };

  const apply = (s: SolverSolution) => {
    let p = project;
    const created = s.teeth.map((z, i) =>
      createGear({ teeth: z, sizing: { mode: "module", value: s.module }, pressureAngle: pressure, thickness: num(thickness) ?? 6, name: `Engrenagem ${project.gears.length + i + 1}` }, project.gears.length + i),
    );
    const spot = freeSpot(p, gearDimensions(created[0]).outsideDiameter / 2);
    created.forEach((g, i) => {
      g.x = spot.x + i * 1000;
      g.y = spot.y;
      const dim = gearDimensions(g);
      const maxBore = 2 * (dim.rootDiameter / 2 - minWall(dim.module)) - project.fabrication.boreClearance;
      const size = Math.min(5, Math.floor(maxBore * 2) / 2);
      g.bore = size >= 1 ? { shape: "circle", size } : { shape: "none", size: 0 };
    });
    p = { ...p, gears: [...p.gears, ...created] };
    for (let i = 0; i + 1 < created.length; i++) {
      const r = connectGears(p, created[i].id, created[i + 1].id, "mesh");
      if (!r.error) p = r.project;
    }
    if (!p.driverId) {
      p = { ...p, driverId: created[0].id };
      p = { ...p, outputId: defaultOutput(p) };
    }
    onApply(p, created.map((g) => g.id), `Conjunto com ${created.length} engrenagens (m ${fmt(s.module, 3)}) adicionado e conectado.`);
  };

  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Assistente de dimensionamento"
      description="Informe os diâmetros desejados, a relação ou a distância entre eixos. O assistente procura um módulo comum e dentes inteiros, sem alterar o que você pediu."
      footer={
        <>
          <ToolButton onClick={onClose}>Fechar</ToolButton>
          <ToolButton variant="primary" icon={<Wand2 />} onClick={run}>
            Calcular alternativas
          </ToolButton>
        </>
      }
    >
      <div className="space-y-3">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-base-content/50">
                <th className="py-1 pr-2 font-semibold">#</th>
                <th className="py-1 pr-2 font-semibold">Diâmetro desejado</th>
                <th className="py-1 pr-2 font-semibold">Tipo</th>
                <th className="py-1 pr-2 font-semibold">Dentes fixos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="py-1 pr-2 font-mono text-base-content/50">{i + 1}</td>
                  <td className="py-1 pr-2">
                    <span className="flex h-8 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 focus-within:border-primary">
                      <input value={r.diameter} onChange={(e) => setRow(i, { diameter: e.target.value })} inputMode="decimal" placeholder="livre" aria-label={`Diâmetro da engrenagem ${i + 1}`} className="w-16 min-w-0 flex-1 bg-transparent outline-none" />
                      <span className="font-mono text-[11px] text-base-content/45">mm</span>
                      <LockBtn on={r.lockDiameter} onClick={() => setRow(i, { lockDiameter: !r.lockDiameter })} label={`diâmetro da engrenagem ${i + 1}`} />
                    </span>
                  </td>
                  <td className="py-1 pr-2">
                    <ToolSelect value={r.kind} onChange={(e) => setRow(i, { kind: e.target.value as DiameterKind })} aria-label={`Tipo de diâmetro ${i + 1}`}>
                      <option value="pitch">primitivo</option>
                      <option value="outside">externo</option>
                    </ToolSelect>
                  </td>
                  <td className="py-1 pr-2">
                    <span className="flex h-8 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 focus-within:border-primary">
                      <input value={r.teeth} onChange={(e) => setRow(i, { teeth: e.target.value, lockTeeth: !!e.target.value.trim() })} inputMode="numeric" placeholder="—" aria-label={`Dentes fixos da engrenagem ${i + 1}`} className="w-12 min-w-0 flex-1 bg-transparent outline-none" />
                      <LockBtn on={r.lockTeeth} onClick={() => setRow(i, { lockTeeth: !r.lockTeeth })} label={`dentes da engrenagem ${i + 1}`} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-1 flex gap-1">
            <ToolButton size="xs" icon={<Plus />} disabled={rows.length >= 6} onClick={() => setRows((r) => [...r, emptyRow()])}>
              Engrenagem
            </ToolButton>
            <ToolButton size="xs" icon={<Minus />} disabled={rows.length <= 2} onClick={() => setRows((r) => r.slice(0, -1))}>
              Remover
            </ToolButton>
          </div>
          <p className="mt-1 text-[11px] text-base-content/50">As engrenagens ficam em sequência (1 engrena com 2, 2 com 3…). Com mais de duas, as do meio são intermediárias.</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Relação desejada (última ÷ primeira)" hint="Ex.: 3 = redução 3:1; 0,5 = multiplicação 1:2">
            <input value={ratio} onChange={(e) => setRatio(e.target.value)} inputMode="decimal" placeholder="opcional" className="h-8 w-full rounded-md border border-base-300 bg-base-100 px-2 text-[13px] outline-none focus:border-primary" />
          </Field>
          <Field label="Distância entre eixos" hint={rows.length === 2 ? "Só para pares" : "Disponível com duas engrenagens"}>
            <span className={cn("flex h-8 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 focus-within:border-primary", rows.length !== 2 && "opacity-50")}>
              <input value={distance} disabled={rows.length !== 2} onChange={(e) => setDistance(e.target.value)} inputMode="decimal" placeholder="opcional" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
              <span className="font-mono text-[11px] text-base-content/45">mm</span>
              <LockBtn on={lockDistance} onClick={() => setLockDistance((v) => !v)} label="distância entre eixos" />
            </span>
          </Field>
          <Field label="Ângulo de pressão">
            <ToolSelect value={pressure} onChange={(e) => setPressure(Number(e.target.value))}>
              {PRESSURE_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {fmtDeg(a)}
                </option>
              ))}
            </ToolSelect>
          </Field>
          <Field label="Módulo bloqueado" hint="Vazio = buscar entre os padronizados">
            <ToolSelect value={module} onChange={(e) => setModule(e.target.value)}>
              <option value="">Buscar automaticamente</option>
              {STANDARD_MODULES.map((m) => (
                <option key={m} value={String(m)}>
                  {fmt(m, 3)} mm
                </option>
              ))}
            </ToolSelect>
          </Field>
          <Field label="Espessura das peças criadas">
            <span className="flex h-8 items-center gap-1 rounded-md border border-base-300 bg-base-100 px-2 focus-within:border-primary">
              <input value={thickness} onChange={(e) => setThickness(e.target.value)} inputMode="decimal" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
              <span className="font-mono text-[11px] text-base-content/45">mm</span>
            </span>
          </Field>
          <div className="space-y-0.5">
            <ToolSwitch label="Evitar rebaixo (undercut)" checked={avoidUndercut} onChange={setAvoidUndercut} />
            <ToolSwitch label="Permitir módulo não padronizado" checked={allowNonStd} onChange={setAllowNonStd} />
          </div>
        </div>

        {result?.error && <InlineAlert type="error">{result.error}</InlineAlert>}
        {result && !result.error && (
          <div className="space-y-2" aria-live="polite">
            {result.conflicts?.map((c, i) => (
              <InlineAlert key={i} type="warning" title="Pedido contraditório">
                <span className="text-[12px]">{c}</span>
              </InlineAlert>
            ))}
            <InlineAlert type={result.exact ? "success" : "warning"} title={result.exact ? "Solução exata encontrada" : "Sem solução exata — estas são as mais próximas"}>
              {!result.exact && <span className="text-[12px]">Os desvios mostram quanto cada medida precisa mudar.</span>}
            </InlineAlert>
            <ol className="space-y-2">
              {result.solutions.map((s, k) => (
                <li key={k} className="rounded-lg border border-base-300 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-bold">
                      {k + 1}. Módulo {fmt(s.module, 4)} mm{" "}
                      <span className="text-[11px] font-semibold text-base-content/50">{s.standard ? `ISO 54 série ${s.standard}` : "não padronizado"}</span>
                    </p>
                    <ToolButton size="xs" variant="primary" onClick={() => apply(s)}>
                      Adicionar ao projeto
                    </ToolButton>
                  </div>
                  <p className="mt-1 text-[12px] tabular-nums">
                    Dentes: <b>{s.teeth.join(" · ")}</b> · Relação {fmtRatio(s.ratio)} · Eixos {s.centerDistances.map((d) => fmt(d, 2)).join(" / ")} mm
                  </p>
                  <p className="text-[12px] tabular-nums text-base-content/65">
                    Ø primitivo {s.pitchDiameters.map((d) => fmt(d, 2)).join(" · ")} mm — Ø externo {s.outsideDiameters.map((d) => fmt(d, 2)).join(" · ")} mm
                  </p>
                  {s.deviations.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[11px]">
                      {s.deviations.map((d, i) => {
                        const exact = d.unit === "mm" ? Math.abs(d.delta) <= 0.01 : Math.abs(d.relative) <= 1e-6;
                        return (
                          <li key={i} className={exact ? "text-success" : "text-base-content/75"}>
                            {d.label}: pedido {d.unit === "mm" ? `${fmt(d.requested, 3)} mm` : fmt(d.requested, 4)} → {d.unit === "mm" ? `${fmt(d.actual, 3)} mm` : fmt(d.actual, 4)}{" "}
                            {exact ? "(exato)" : `(${d.delta > 0 ? "+" : ""}${fmt(d.unit === "mm" ? d.delta : d.relative * 100, 3)}${d.unit === "mm" ? " mm" : "%"})`}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {s.warnings.map((w, i) => (
                    <p key={i} className="mt-0.5 text-[11px] text-warning">
                      ⚠ {w}
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </ToolDialog>
  );
}

function LockBtn({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={on ? `Desbloquear ${label}` : `Bloquear ${label}`} title={on ? "Bloqueado (preservado)" : "Bloquear"} className={cn("shrink-0 rounded p-0.5", on ? "text-primary" : "text-base-content/35 hover:text-base-content")}>
      {on ? <Lock size={12} /> : <LockOpen size={12} />}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[12px] font-semibold text-base-content/70">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-base-content/50">{hint}</span>}
    </label>
  );
}
