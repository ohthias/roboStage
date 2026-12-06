"use client";

import { ArrowRightFromLine, ChevronLeft, ChevronRight, CopyPlus, Pause, Play, RotateCcw, TriangleAlert } from "lucide-react";
import { IconButton, Segmented, ToolMenu, ToolSwitch, cn } from "@/components/stage";
import { STRATEGY_PHASES, type StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import type { Scenario } from "../types";
import { SPEEDS, type Speed } from "../hooks/usePlayback";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Timeline({
  scenario,
  phase,
  onPhase,
  playback,
  duration,
  conflictCount,
  playAll,
  onPlayAll,
  onCarryForward,
  onCopyPhase,
  compact,
}: {
  scenario: Scenario;
  phase: StrategyPhaseKey;
  onPhase: (k: StrategyPhaseKey) => void;
  playback: {
    t: number;
    playing: boolean;
    speed: Speed;
    setSpeed: (s: Speed) => void;
    play: () => void;
    pause: () => void;
    restart: () => void;
    seek: (t: number) => void;
  };
  duration: number;
  conflictCount: number;
  playAll: boolean;
  onPlayAll: (v: boolean) => void;
  onCarryForward?: () => void;
  onCopyPhase?: (to: StrategyPhaseKey) => void;
  compact?: boolean;
}) {
  const idx = STRATEGY_PHASES.findIndex((p) => p.key === phase);
  const prev = STRATEGY_PHASES[idx - 1];
  const next = STRATEGY_PHASES[idx + 1];
  const teleop = STRATEGY_PHASES.filter((p) => p.period === "TELEOP");
  const counts = (k: StrategyPhaseKey) => {
    const p = scenario.phases[k];
    return p.paths.length + p.objectives.length + p.cycles.length + p.regions.length + p.notes.length + p.drawings.length;
  };

  const phaseBtn = (k: StrategyPhaseKey) => {
    const info = STRATEGY_PHASES.find((p) => p.key === k)!;
    const on = k === phase;
    const n = counts(k);
    return (
      <button
        key={k}
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => onPhase(k)}
        className={cn(
          "group relative flex min-w-0 flex-1 flex-col items-start justify-center rounded-md border px-2 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary",
          on ? "border-primary bg-primary text-primary-content" : "border-base-300 bg-base-100 hover:border-base-content/30",
          k === "transition" && "max-w-24 flex-[0.5]",
        )}
      >
        <span className="w-full truncate text-[12px] font-bold leading-tight">{info.short}</span>
        <span className={cn("font-mono text-[10px] leading-tight", on ? "text-primary-content/80" : "text-base-content/50")}>{info.time}</span>
        {n > 0 && (
          <span className={cn("absolute right-1 top-1 rounded px-1 font-mono text-[9px] font-bold", on ? "bg-primary-content/20" : "bg-base-200 text-base-content/60")} aria-label={`${n} elementos`}>
            {n}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-2">
      <div role="tablist" aria-label="Fases da partida" className="flex items-stretch gap-1.5">
        {phaseBtn("auto")}
        {phaseBtn("transition")}
        <div className="relative flex min-w-0 flex-[3] gap-1 rounded-lg border border-dashed border-base-300 p-1 pt-3">
          <span className="absolute -top-2 left-2 bg-base-100 px-1 font-mono text-[9px] font-bold uppercase tracking-wider text-base-content/50">TELEOP · oficial · 2:00</span>
          {teleop.map((p) => phaseBtn(p.key))}
        </div>
      </div>
      {!compact && (
        <p className="text-[10px] text-base-content/45">
          AUTO, Transição e TELEOP são as fases oficiais. Ciclos, FLOWERS e Fechamento são divisões só de planejamento (janelas de 1:00 e 0:20).
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <IconButton label="Fase anterior" icon={<ChevronLeft />} disabled={!prev} onClick={() => prev && onPhase(prev.key)} />
        <IconButton label="Reiniciar" icon={<RotateCcw />} onClick={playback.restart} />
        <IconButton
          variant="primary"
          label={playback.playing ? "Pausar" : "Reproduzir"}
          icon={playback.playing ? <Pause /> : <Play />}
          onClick={playback.playing ? playback.pause : playback.play}
        />
        <IconButton label="Próxima fase" icon={<ChevronRight />} disabled={!next} onClick={() => next && onPhase(next.key)} />
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={playback.t}
          onChange={(e) => playback.seek(Number(e.target.value))}
          aria-label="Instante da reprodução"
          className="range range-xs range-primary mx-1 min-w-24 flex-1"
        />
        <span className="w-16 text-right font-mono text-[11px] tabular-nums text-base-content/60">
          {fmt(playback.t)} / {fmt(duration)}
        </span>
        <Segmented
          size="xs"
          label="Velocidade"
          value={String(playback.speed)}
          onChange={(v) => playback.setSpeed(Number(v) as Speed)}
          options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))}
        />
        <ToolSwitch label="Seguir fases" checked={playAll} onChange={onPlayAll} className="ml-1 gap-1.5 text-[11px]" />
        {conflictCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-error/10 px-1.5 py-0.5 text-[11px] font-semibold text-error" title="Robôs ocupando a mesma área no mesmo instante">
            <TriangleAlert size={12} /> {conflictCount} possível{conflictCount > 1 ? "is" : ""} conflito{conflictCount > 1 ? "s" : ""}
          </span>
        )}
        {(onCarryForward || onCopyPhase) && <span className="flex-1" />}
        {onCarryForward && next && <IconButton label="Levar posições finais para a próxima fase" icon={<ArrowRightFromLine />} onClick={onCarryForward} />}
        {onCopyPhase && (
          <ToolMenu
            label="Duplicar fase"
            icon={<CopyPlus />}
            align="end"
            items={STRATEGY_PHASES.filter((p) => p.key !== phase).map((p) => ({ label: `Copiar para ${p.label}`, onSelect: () => onCopyPhase(p.key) }))}
          />
        )}
      </div>
    </div>
  );
}
