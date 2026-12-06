"use client";

import { Check, TriangleAlert, Info } from "lucide-react";
import { CountUp, ToolInput, cn } from "@/components/stage";
import { RANKING_POINTS } from "@/features/leagues/ftc/lib/biobuzz";
import type { AlliancePlan, Scenario } from "../types";
import { PHASE_KEYS, clamp, phaseInfo, robotLabel } from "../lib/model";
import type { PlanEstimate } from "../lib/score";
import { NumberStepper } from "./ui";

export function RpBadges({ est, compact }: { est: PlanEstimate; compact?: boolean }) {
  const s = est.score;
  const items = [
    { label: "SWARM", ok: s.rp.swarm, detail: `${s.swarm}/${RANKING_POINTS.swarmThreshold} pts de LEAVE + PARK` },
    { label: "POLL 1", ok: s.rp.pollinator1, detail: `${s.tips}/${RANKING_POINTS.pollinator1Tips} TIPs` },
    { label: "POLL 2", ok: s.rp.pollinator2, detail: `${s.tips}/${RANKING_POINTS.pollinator2Tips} TIPs` },
  ];
  return (
    <ul className="flex flex-wrap gap-1">
      {items.map((it) => (
        <li
          key={it.label}
          title={it.detail}
          className={cn(
            "inline-flex h-6 items-center gap-1 rounded px-1.5 font-mono text-[11px] font-bold transition-colors",
            it.ok ? "bg-success/15 text-success" : "bg-base-content/[0.07] text-base-content/45",
          )}
        >
          {it.ok && <Check size={11} />}
          {it.label}
          {!compact && <span className="font-normal opacity-70">· {it.detail.split(" ")[0]}</span>}
        </li>
      ))}
    </ul>
  );
}

export default function ScorePanel({ plan, scenario, est, onChange }: { plan: AlliancePlan; scenario: Scenario; est: PlanEstimate; onChange: (p: AlliancePlan) => void }) {
  const s = est.score;
  const allies = scenario.robots.filter((r) => r.side === "ally");
  const max = Math.max(1, ...PHASE_KEYS.map((k) => est.byPhase[k]));
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3">
        <p className="font-mono text-4xl font-black tabular-nums leading-none">
          <CountUp value={s.total} />
          <span className="ml-1 text-xs font-semibold text-base-content/45">pts</span>
        </p>
        <p className="pb-0.5 font-mono text-[11px] text-base-content/60">
          AUTO <b className="text-base-content">{s.auto}</b> · TELEOP <b className="text-base-content">{s.teleop}</b> · {s.tips} TIPs
        </p>
      </div>
      <RpBadges est={est} />

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Por fase</p>
        <ul className="space-y-1">
          {PHASE_KEYS.filter((k) => k !== "transition").map((k) => (
            <li key={k} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-[12px]">
              <span className="truncate text-base-content/65">{phaseInfo(k).short}</span>
              <span className="h-2 overflow-hidden rounded-full bg-base-200">
                <span className="block h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(est.byPhase[k] / max) * 100}%` }} />
              </span>
              <span className="text-right font-mono font-bold tabular-nums">{est.byPhase[k]}</span>
            </li>
          ))}
          {est.allianceExtra > 0 && (
            <li className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-[12px]">
              <span className="truncate text-base-content/65" title="POLLEN que já estava nas FLOWERS possuídas">POLLEN nas FLOWERS</span>
              <span />
              <span className="text-right font-mono font-bold tabular-nums">{est.allianceExtra}</span>
            </li>
          )}
        </ul>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Contribuição dos robôs</p>
        <ul className="space-y-1">
          {est.byRobot.map((r) => {
            const robot = allies.find((a) => a.id === r.robotId);
            if (!robot) return null;
            return (
              <li key={r.robotId} className="flex items-center gap-2 text-[12px]">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: robot.color }} />
                <span className="min-w-0 flex-1 truncate font-semibold">{robotLabel(robot)}</span>
                <span className="font-mono text-base-content/55">
                  {r.auto} + {r.teleop}
                </span>
                <b className="w-9 text-right font-mono tabular-nums">{r.total}</b>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-1 border-t border-base-300 pt-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">FLOWERS da aliança</p>
        <NumberStepper label="FLOWERS para possuir" value={plan.flowersOwned} max={4} onChange={(v) => onChange({ ...plan, flowersOwned: v })} />
        <NumberStepper label="POLLEN já em cada FLOWER" value={plan.pollenPerFlower} max={4} onChange={(v) => onChange({ ...plan, pollenPerFlower: v })} />
        <label className="flex items-center justify-between gap-2 text-[12px] text-base-content/70">
          Adversário esperado
          <ToolInput
            type="number"
            min={0}
            max={2000}
            inputMode="numeric"
            placeholder="—"
            value={plan.opponent ?? ""}
            onChange={(e) => onChange({ ...plan, opponent: e.target.value === "" ? null : clamp(Number(e.target.value), 0, 2000) })}
            suffix="pts"
            className="w-24"
          />
        </label>
      </div>

      {est.warnings.length > 0 && (
        <ul className="space-y-1">
          {est.warnings.map((w) => (
            <li
              key={w.text}
              className={cn(
                "flex gap-1.5 rounded-md px-2 py-1.5 text-[12px] leading-snug",
                w.level === "warn" ? "bg-warning/15 text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-base-content))]" : "bg-info/[0.08] text-base-content/75",
              )}
            >
              {w.level === "warn" ? <TriangleAlert size={13} className="mt-0.5 shrink-0" /> : <Info size={13} className="mt-0.5 shrink-0 text-info" />}
              {w.text}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-base-content/45">Estimativa a partir das metas de cada fase (tabela 10-2 do manual). Posições na arena não geram pontos.</p>
    </div>
  );
}
