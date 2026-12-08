"use client";

import { FlaskConical, Pause, Play, RotateCcw } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolSwitch } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { BoardId, RawValue, SensorConfig } from "../types";
import { defaultRange } from "../lib/boards";
import { COLOR_SWATCH } from "../lib/classify";
import { DEMO_PRESETS, surfaceValue, type DemoPresetId, type DemoState, type DemoSurface } from "../lib/demo";

type Props = {
  demo: DemoState;
  sensors: SensorConfig[];
  board: BoardId;
  onPatch: (p: Partial<DemoState>) => void;
  onManual: (sensorId: string, value: RawValue) => void;
  onResetRoute: () => void;
};

const FILLS: { id: DemoSurface; label: string }[] = [
  { id: "white", label: "Tudo branco" },
  { id: "black", label: "Tudo preto" },
  { id: "green", label: "Tudo verde" },
];

/** Controles do modo de demonstração (dados simulados, sem hardware). */
export function DemoControls({ demo, sensors, board, onPatch, onManual, onResetRoute }: Props) {
  const showOffset = demo.preset !== "white" && demo.preset !== "custom" && demo.preset !== "fill";
  const presetInfo = DEMO_PRESETS.find((p) => p.id === demo.preset);

  return (
    <section aria-label="Controles da demonstração" className="space-y-3 rounded-lg border border-accent/50 bg-accent/[0.08] p-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[13px] font-bold">
          <FlaskConical size={15} className="text-[color-mix(in_oklab,var(--color-accent)_50%,var(--color-base-content))]" />
          Simulação · nenhum dado vem de um robô
        </p>
        <span className="flex items-center gap-3">
          <ToolSwitch label="Ruído" checked={demo.noise} onChange={(noise) => onPatch({ noise })} className="py-0" />
          <Segmented<"up" | "down">
            size="xs"
            label="Polaridade simulada"
            value={demo.polarity}
            onChange={(polarity) => onPatch({ polarity })}
            options={[
              { value: "up", label: "Sobe no escuro", title: "Valor aumenta sobre o preto (TCRT5000, QTR-A)" },
              { value: "down", label: "Desce no escuro", title: "Valor diminui sobre o preto: teste a inversão" },
            ]}
          />
        </span>
      </header>

      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Situação da pista">
        {DEMO_PRESETS.map((p) => (
          <ToolButton key={p.id} size="xs" role="radio" aria-checked={demo.preset === p.id} active={demo.preset === p.id} onClick={() => onPatch({ preset: p.id as DemoPresetId, playing: p.id === "route" ? true : demo.playing })}>
            {p.label}
          </ToolButton>
        ))}
        <span aria-hidden className="mx-1 w-px self-stretch bg-base-300" />
        {FILLS.map((f) => (
          <ToolButton key={f.id} size="xs" active={demo.preset === "fill" && demo.fill === f.id} onClick={() => onPatch({ preset: "fill", fill: f.id })} icon={<span className="size-3 rounded-sm border border-base-content/25" style={{ background: COLOR_SWATCH[f.id] }} />}>
            {f.label}
          </ToolButton>
        ))}
      </div>
      {presetInfo && <p className="text-[12px] text-base-content/65">{presetInfo.description}</p>}

      {showOffset && (
        <label className="flex items-center gap-3 text-[12px]">
          <span className="w-36 shrink-0 text-base-content/70">Deslocamento da linha</span>
          <input type="range" min={-60} max={60} step={1} value={demo.lineOffset} onChange={(e) => onPatch({ lineOffset: Number(e.target.value) })} className="range range-xs range-primary flex-1" aria-label="Deslocamento lateral da linha" />
          <span className="w-14 text-right font-mono tabular-nums">{demo.lineOffset} mm</span>
        </label>
      )}

      {demo.preset === "route" && (
        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          <ToolButton size="xs" icon={demo.playing ? <Pause /> : <Play />} onClick={() => onPatch({ playing: !demo.playing })}>
            {demo.playing ? "Pausar percurso" : "Andar"}
          </ToolButton>
          <IconButton size="xs" label="Voltar ao início do percurso" icon={<RotateCcw />} onClick={onResetRoute} />
          <label className="flex flex-1 items-center gap-2">
            <span className="shrink-0 text-base-content/70">Velocidade</span>
            <input type="range" min={20} max={400} step={10} value={demo.speed} onChange={(e) => onPatch({ speed: Number(e.target.value) })} className="range range-xs range-primary min-w-24 flex-1" aria-label="Velocidade do percurso" />
            <span className="w-16 text-right font-mono tabular-nums">{demo.speed} mm/s</span>
          </label>
        </div>
      )}

      {demo.preset === "custom" && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {sensors.map((s, i) => {
            const v = demo.manual[s.id] ?? surfaceValue(s, i, "white", board, demo.polarity);
            const r = defaultRange(board, s.readingType === "rgb" ? "analog" : s.readingType);
            const numeric = typeof v === "number" ? v : Array.isArray(v) ? Math.round((v[0] + v[1] + v[2]) / 3) : 0;
            return (
              <li key={s.id} className="rounded-md border border-base-300 bg-base-100 p-2">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold">
                    {s.name} <span className="font-mono text-base-content/50">{s.port}</span>
                  </span>
                  <span className="flex gap-0.5">
                    {(["white", "black", "green"] as const).map((surf) => (
                      <button
                        key={surf}
                        type="button"
                        title={`Simular ${surf === "white" ? "branco" : surf === "black" ? "preto" : "verde"}`}
                        aria-label={`${s.name}: simular ${surf === "white" ? "branco" : surf === "black" ? "preto" : "verde"}`}
                        onClick={() => onManual(s.id, surfaceValue(s, i, surf, board, demo.polarity))}
                        className="size-5 rounded border border-base-content/25 focus-visible:outline-2 focus-visible:outline-primary"
                        style={{ background: COLOR_SWATCH[surf] }}
                      />
                    ))}
                  </span>
                </div>
                {s.readingType === "rgb" ? (
                  <p className="pt-1 text-[11px] text-base-content/55">Sensor RGB: use os botões de cor.</p>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="range"
                      min={s.readingType === "digital" ? 0 : r.min}
                      max={s.readingType === "digital" ? 1 : r.max}
                      step={1}
                      value={numeric}
                      onChange={(e) => onManual(s.id, Number(e.target.value))}
                      className={cn("range range-xs flex-1", "range-primary")}
                      aria-label={`Valor simulado de ${s.name}`}
                    />
                    <span className="w-11 text-right font-mono text-[12px] tabular-nums">{numeric}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
