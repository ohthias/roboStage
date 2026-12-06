"use client";

import { Pause, Play, RotateCcw, Repeat, SkipForward, Info } from "lucide-react";
import { IconButton, ToolButton, ToolSelect } from "@/components/stage";
import type { ProjectValidation } from "@/features/quickbrick/gear-simulator/lib/graph";
import { fmt, fmtRatio } from "@/features/quickbrick/gear-simulator/lib/math";
import { motionOf, trainMetrics, type Turn } from "@/features/quickbrick/gear-simulator/lib/simulation";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";
import type { LearnTopicId } from "../lib/learn";

const RATES = [0.1, 0.25, 0.5, 1, 2, 4];

function TurnIcon({ turn }: { turn: Turn | null }) {
  if (!turn || turn === "parada") return <span className="text-base-content/50">parada</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className={turn === "horário" ? "" : "inline-block -scale-x-100"}>
        ↻
      </span>
      {turn}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0 px-3 py-1">
      <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-base-content/50">{label}</p>
      <p className="truncate text-[14px] font-bold tabular-nums">{value}</p>
      {sub && <p className="truncate text-[11px] text-base-content/55">{sub}</p>}
    </div>
  );
}

export function SimulationBar({
  project,
  validation,
  selectedId,
  playing,
  rate,
  direction,
  onPlay,
  onReset,
  onStep,
  onRate,
  onReverse,
  onRpm,
  onHelp,
}: {
  project: GearProject;
  validation: ProjectValidation;
  selectedId: string | null;
  playing: boolean;
  rate: number;
  direction: 1 | -1;
  onPlay: () => void;
  onReset: () => void;
  onStep: () => void;
  onRate: (r: number) => void;
  onReverse: () => void;
  onRpm: (rpm: number) => void;
  onHelp: (t: LearnTopicId) => void;
}) {
  const driver = project.gears.find((g) => g.id === project.driverId);
  const metrics = trainMetrics(project, validation.kinematics, direction);
  const can = validation.canSimulate;
  const reason = !driver ? "Defina uma engrenagem motora." : !can ? "Corrija os erros do trem de engrenagens para simular." : null;

  // Par do selecionado (relação individual e distância entre centros).
  const sel = project.gears.find((g) => g.id === selectedId);
  const selConn = sel ? project.connections.find((c) => c.type === "mesh" && (c.a === sel.id || c.b === sel.id)) : undefined;
  const selStatus = selConn ? validation.byConnection.get(selConn.id) : undefined;
  const selPartner = selConn ? project.gears.find((g) => g.id === (selConn.a === sel!.id ? selConn.b : selConn.a)) : undefined;
  const selMotion = sel ? motionOf(validation.kinematics.factor.get(sel.id), driver?.inputRpm ?? 0, direction) : null;

  return (
    <div className="flex flex-wrap items-stretch gap-y-1 border-t border-base-300 bg-base-100">
      <div className="flex items-center gap-1 border-r border-base-300 px-2 py-1.5" role="group" aria-label="Controles da simulação">
        <ToolButton variant="primary" size="md" icon={playing ? <Pause /> : <Play />} disabled={!can} onClick={onPlay} title={reason ?? (playing ? "Pausar (Espaço)" : "Iniciar (Espaço)")}>
          {playing ? "Pausar" : "Simular"}
        </ToolButton>
        <IconButton label="Avançar um dente" icon={<SkipForward />} onClick={onStep} disabled={!can || playing} />
        <IconButton label="Reiniciar" icon={<RotateCcw />} onClick={onReset} disabled={!can} />
        <IconButton label="Inverter sentido" icon={<Repeat />} onClick={onReverse} disabled={!can} active={direction === -1} />
        <label className="ml-1 flex items-center gap-1 text-[11px] text-base-content/60">
          <span className="sr-only sm:not-sr-only">Reprodução</span>
          <ToolSelect value={rate} onChange={(e) => onRate(Number(e.target.value))} aria-label="Velocidade de reprodução" className="!h-7 w-[4.5rem]">
            {RATES.map((r) => (
              <option key={r} value={r}>
                {fmt(r)}×
              </option>
            ))}
          </ToolSelect>
        </label>
        {driver && (
          <label className="flex items-center gap-1 text-[11px] text-base-content/60">
            <span className="sr-only sm:not-sr-only">Entrada</span>
            <input
              type="number"
              min={0}
              max={10000}
              step={5}
              value={driver.inputRpm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0 && v <= 10000) onRpm(v);
              }}
              aria-label="Velocidade de entrada (RPM)"
              className="h-7 w-16 rounded-md border border-base-300 bg-base-100 px-1.5 text-[12px] tabular-nums focus:border-primary focus:outline-none"
            />
            <span>RPM</span>
          </label>
        )}
      </div>

      {reason ? (
        <p className="flex items-center px-3 text-[12px] text-base-content/60">{reason}</p>
      ) : (
        metrics && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center divide-x divide-base-300">
            <Stat label="Entrada" value={`${fmt(metrics.inputRpm, 1)} RPM`} sub={<TurnIcon turn={metrics.inputTurn} />} />
            <Stat label="Saída" value={metrics.outputRpm != null ? `${fmt(metrics.outputRpm, 2)} RPM` : "—"} sub={metrics.outputTurn ? <TurnIcon turn={metrics.outputTurn} /> : "defina a saída"} />
            <Stat label="ω entrada / saída" value={`${fmt(metrics.inputOmega, 2)} / ${metrics.outputOmega != null ? fmt(metrics.outputOmega, 2) : "—"}`} sub="rad/s" />
            <Stat label="Relação total" value={metrics.totalRatio != null ? fmtRatio(metrics.totalRatio) : "—"} sub={metrics.totalRatio != null ? (metrics.totalRatio > 1 + 1e-9 ? "redução" : metrics.totalRatio < 1 - 1e-9 ? "multiplicação" : "1:1") : undefined} />
            <Stat label="Torque teórico" value={metrics.torqueFactor != null ? `× ${fmt(metrics.torqueFactor, 3)}` : "—"} sub="ideal, sem perdas" />
            {sel && selMotion && (
              <Stat
                label={sel.name}
                value={`${fmt(selMotion.rpm, 2)} RPM`}
                sub={
                  <>
                    <TurnIcon turn={selMotion.turn} />
                    {selPartner && selStatus?.ratio != null && (
                      <>
                        {" "}· par {fmtRatio(selStatus.ratio)} · eixos {fmt(selStatus.centerDistanceActual ?? NaN, 2)} mm
                      </>
                    )}
                  </>
                }
              />
            )}
            {metrics.stages.length > 1 && (
              <div className="hidden px-3 py-1 text-[11px] text-base-content/60 xl:block">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-base-content/50">Estágios</p>
                <p className="tabular-nums">{metrics.stages.map((s) => (s.type === "shaft" ? "eixo" : fmtRatio(s.ratio))).join(" → ")}</p>
              </div>
            )}
          </div>
        )
      )}
      <button type="button" onClick={() => onHelp("kinematic")} className="ml-auto flex items-center gap-1 px-3 text-[11px] text-base-content/55 hover:text-primary">
        <Info size={12} /> Simulação cinemática ideal
      </button>
    </div>
  );
}
