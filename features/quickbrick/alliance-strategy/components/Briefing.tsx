"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Printer, RotateCcw, Target, X } from "lucide-react";
import { STRATEGY_PHASES, type StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { ROLES } from "@/features/leagues/ftc/lib/strategy";
import { cn, useDialogBehavior } from "@/components/stage";
import type { AlliancePlan, Scenario } from "../types";
import { ALLIANCE_HEX, phaseInfo, robotLabel, roleShort } from "../lib/model";
import { findConflicts, findCrossings, phaseDuration } from "../lib/playback";
import type { PlanEstimate } from "../lib/score";
import { usePlayback } from "../hooks/usePlayback";
import Arena from "./Arena";
import { RpBadges } from "./ScorePanel";

/** Modo apresentação: tela cheia, sem ferramentas, para conversar com o parceiro na fila. */
export default function Briefing({
  plan,
  scenario,
  est,
  initialPhase,
  onClose,
  onPrint,
}: {
  plan: AlliancePlan;
  scenario: Scenario;
  est: PlanEstimate;
  initialPhase: StrategyPhaseKey;
  onClose: () => void;
  onPrint: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogBehavior(true, onClose, ref);
  const [phase, setPhase] = useState<StrategyPhaseKey>(initialPhase);
  const duration = phaseDuration(scenario, phase);
  const pb = usePlayback(duration);
  const conflicts = useMemo(() => findConflicts(scenario, phase, plan.alliance), [scenario, phase, plan.alliance]);
  const crossings = useMemo(() => findCrossings(scenario.phases[phase].paths), [scenario, phase]);
  const idx = STRATEGY_PHASES.findIndex((p) => p.key === phase);
  const info = phaseInfo(phase);
  const allies = scenario.robots.filter((r) => r.side === "ally");
  const color = ALLIANCE_HEX[plan.alliance];
  const ph = scenario.phases[phase];
  const changePhase = (k: StrategyPhaseKey) => {
    setPhase(k);
    pb.restart();
  };
  const go = (d: number) => {
    const n = STRATEGY_PHASES[idx + d];
    if (n) changePhase(n.key);
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Briefing da aliança"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === " " && e.target === e.currentTarget) {
          e.preventDefault();
          if (pb.playing) pb.pause();
          else pb.play();
        }
      }}
      className="stage-night fixed inset-0 z-[70] overflow-y-auto bg-[#141109] text-white outline-none"
    >
      <div className="mx-auto flex min-h-full max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-8 w-2 rounded-full" style={{ background: color }} aria-hidden />
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.2em]" style={{ color }}>
              {plan.match ? `Partida ${plan.match}` : "Partida"} · aliança {plan.alliance === "red" ? "vermelha" : "azul"} · {scenario.name}
            </p>
            <h2 className="truncate text-2xl font-black tracking-tight sm:text-3xl">{allies.map((r) => robotLabel(r)).join(" + ")}</h2>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onPrint} className="btn btn-ghost btn-sm gap-1.5 text-white">
              <Printer size={16} /> Imprimir
            </button>
            <button type="button" onClick={onClose} className="btn btn-circle btn-ghost text-white" aria-label="Fechar briefing">
              <X size={22} />
            </button>
          </div>
        </header>

        <nav aria-label="Fases" className="flex gap-1.5 overflow-x-auto pb-1">
          {STRATEGY_PHASES.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-current={p.key === phase ? "step" : undefined}
              onClick={() => changePhase(p.key)}
              className={cn(
                "shrink-0 rounded-lg border px-3 py-1.5 text-left transition-colors",
                p.key === phase ? "border-white bg-white text-[#141109]" : "border-white/20 text-white/70 hover:border-white/50",
              )}
            >
              <span className="block text-sm font-bold">{p.short}</span>
              <span className="block font-mono text-[10px] opacity-70">{p.time}</span>
            </button>
          ))}
        </nav>

        <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <section className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-2xl bg-white/[0.04] p-2">
              <Arena
                plan={plan}
                scenario={scenario}
                phase={phase}
                tool="select"
                selection={null}
                onSelect={() => {}}
                showGrid
                showNotes
                showPaths
                playT={pb.active ? pb.t : null}
                conflicts={conflicts}
                crossings={crossings}
                readOnly
                className="mx-auto aspect-square max-h-[70dvh] w-full rounded-xl bg-base-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-circle btn-ghost btn-sm text-white" onClick={() => go(-1)} disabled={idx === 0} aria-label="Fase anterior">
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="btn btn-circle btn-ghost btn-sm text-white" onClick={pb.restart} aria-label="Reiniciar">
                <RotateCcw size={16} />
              </button>
              <button type="button" className="btn btn-circle btn-primary" onClick={pb.playing ? pb.pause : pb.play} aria-label={pb.playing ? "Pausar" : "Reproduzir jogada"}>
                {pb.playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button type="button" className="btn btn-circle btn-ghost btn-sm text-white" onClick={() => go(1)} disabled={idx === STRATEGY_PHASES.length - 1} aria-label="Próxima fase">
                <ChevronRight size={18} />
              </button>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-white/80" style={{ width: `${(pb.t / Math.max(0.1, duration)) * 100}%` }} />
              </div>
              {conflicts.length > 0 && <span className="rounded bg-error/30 px-2 py-0.5 text-xs font-bold">{conflicts.length} conflito(s) possível(is)</span>}
            </div>
          </section>

          <section className="space-y-3">
            <div className="rounded-2xl bg-white/[0.06] p-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">
                {info.label} · {info.official ? "fase oficial" : "planejamento"}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {allies.map((r) => {
                  const role = ph.roles[r.id] ?? "idle";
                  const objectives = ph.objectives.filter((o) => o.robotId === r.id).sort((a, b) => a.priority - b.priority);
                  return (
                    <article key={r.id} className="rounded-xl border border-white/10 p-3" style={{ borderLeft: `6px solid ${r.color}` }}>
                      <p className="font-mono text-xl font-black">{robotLabel(r)}</p>
                      {r.name && r.team && <p className="text-xs text-white/55">{r.name}</p>}
                      <p className="mt-2 text-lg font-bold">{ROLES[role].label}</p>
                      {ph.duties[r.id] && <p className="mt-1 text-sm text-white/75">{ph.duties[r.id]}</p>}
                      {objectives.length > 0 && (
                        <ol className="mt-2 space-y-1 text-sm">
                          {objectives.map((o) => (
                            <li key={o.id} className="flex items-center gap-1.5">
                              <Target size={14} className="shrink-0 opacity-70" />
                              <span className="font-mono text-xs opacity-60">{o.priority}ª</span> {o.label}
                            </li>
                          ))}
                        </ol>
                      )}
                      {r.notes && <p className="mt-2 rounded bg-white/5 px-2 py-1 text-xs text-white/70">Obs.: {r.notes}</p>}
                    </article>
                  );
                })}
              </div>
              {ph.notes.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-white/80">
                  {ph.notes.map((n) => (
                    <li key={n.id}>• {n.text}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-white/[0.06] p-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">Estratégia por fase</p>
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {STRATEGY_PHASES.map((p) => (
                    <tr key={p.key} className={cn("border-b border-white/10 last:border-0", p.key === phase && "bg-white/[0.06]")}>
                      <th scope="row" className="py-1.5 pr-2 text-left font-mono text-xs font-bold text-white/60">
                        {p.short}
                      </th>
                      {allies.map((r) => (
                        <td key={r.id} className="py-1.5 pr-2 font-semibold">
                          {roleShort(scenario.phases[p.key].roles[r.id])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-white/[0.06] p-4">
              <div className="flex flex-wrap items-end gap-3">
                <p className="font-mono text-5xl font-black tabular-nums">
                  {est.score.total}
                  <span className="ml-1 text-base opacity-60">pts</span>
                </p>
                <p className="pb-1 font-mono text-sm text-white/70">
                  AUTO {est.score.auto} · TELEOP {est.score.teleop} · {est.score.tips} TIPs
                </p>
              </div>
              <div className="mt-2 [&_li]:bg-white/10 [&_li]:text-white">
                <RpBadges est={est} compact />
              </div>
              {plan.notes.trim() && <p className="mt-3 text-sm text-white/80">Obs.: {plan.notes.trim()}</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
