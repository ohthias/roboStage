"use client";

import { STRATEGY_PHASES } from "@/features/leagues/ftc/lib/biobuzz";
import type { AlliancePlan, Scenario } from "../types";
import { robotLabel, roleShort } from "../lib/model";
import type { PlanEstimate } from "../lib/score";
import Arena from "./Arena";

export const PRINT_ID = "alliance-strategy-print";

/**
 * Ficha impressa do briefing. Fica escondida na tela e é a única coisa
 * visível na impressão (regra de @media print abaixo).
 */
export default function PrintSheet({ plan, scenario, est }: { plan: AlliancePlan; scenario: Scenario; est: PlanEstimate }) {
  const allies = scenario.robots.filter((r) => r.side === "ally");
  return (
    <div id={PRINT_ID} className="hidden bg-white p-6 text-black print:block" aria-hidden>
      <style>{`@media print { @page { size: A4; margin: 10mm; } body * { visibility: hidden !important; } #${PRINT_ID}, #${PRINT_ID} * { visibility: visible !important; } #${PRINT_ID} { position: absolute; left: 0; top: 0; width: 100%; } }`}</style>
      <header className="flex items-end justify-between border-b-2 border-black pb-2">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest">RoboStage · Estratégia da Aliança · FTC BIOBUZZ</p>
          <h1 className="text-2xl font-black">
            {plan.name} — {scenario.name}
          </h1>
          <p className="text-sm">
            {plan.match ? `Partida ${plan.match} · ` : ""}Aliança {plan.alliance === "red" ? "VERMELHA" : "AZUL"} · {allies.map((r) => robotLabel(r)).join(" + ")}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-3xl font-black">{est.score.total} pts</p>
          <p className="text-xs">
            AUTO {est.score.auto} · TELEOP {est.score.teleop} · {est.score.tips} TIPs · RP bônus {est.score.rp.bonus}
          </p>
        </div>
      </header>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {STRATEGY_PHASES.filter((p) => p.key !== "transition").map((p) => (
          <figure key={p.key} className="break-inside-avoid">
            <Arena
              plan={plan}
              scenario={scenario}
              phase={p.key}
              tool="select"
              selection={null}
              onSelect={() => {}}
              showGrid
              showNotes
              showPaths
              playT={null}
              conflicts={[]}
              crossings={[]}
              readOnly
              className="aspect-square w-full border border-black/30"
            />
            <figcaption className="text-center text-xs font-bold">
              {p.label} · {p.time}
            </figcaption>
          </figure>
        ))}
        <div className="text-xs">
          <p className="font-bold">Responsabilidades</p>
          <table className="mt-1 w-full border-collapse">
            <thead>
              <tr>
                <th className="border border-black/40 px-1 text-left">Fase</th>
                {allies.map((r) => (
                  <th key={r.id} className="border border-black/40 px-1 text-left">
                    {robotLabel(r)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STRATEGY_PHASES.map((p) => (
                <tr key={p.key}>
                  <td className="border border-black/40 px-1 font-mono">{p.short}</td>
                  {allies.map((r) => (
                    <td key={r.id} className="border border-black/40 px-1 align-top">
                      <b>{roleShort(scenario.phases[p.key].roles[r.id])}</b>
                      {scenario.phases[p.key].duties[r.id] ? ` — ${scenario.phases[p.key].duties[r.id]}` : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="mt-3 grid grid-cols-2 gap-3 text-xs">
        {allies.map((r) => (
          <div key={r.id} className="border border-black/40 p-2">
            <p className="font-bold">
              {robotLabel(r)} {r.name && r.team ? `· ${r.name}` : ""}
            </p>
            <p className="mt-1">
              Objetivos:{" "}
              {STRATEGY_PHASES.flatMap((p) => scenario.phases[p.key].objectives.filter((o) => o.robotId === r.id).map((o) => `${p.short}: ${o.label} (${o.priority}ª)`)).join(" · ") || "—"}
            </p>
            {r.notes && <p className="mt-1">Obs. para os pilotos: {r.notes}</p>}
          </div>
        ))}
      </section>
      {est.warnings.length > 0 && (
        <ul className="mt-2 list-disc pl-4 text-[11px]">
          {est.warnings.map((w) => (
            <li key={w.text}>{w.text}</li>
          ))}
        </ul>
      )}
      {plan.notes.trim() && <p className="mt-2 text-xs">Observações: {plan.notes.trim()}</p>}
    </div>
  );
}
