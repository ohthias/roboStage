"use client";

import { memo } from "react";
import { FlipHorizontal2 } from "lucide-react";
import { ToolBadge } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { DataSource, DetectionMode, SensorConfig } from "../types";
import { REFLECTANCE_LABEL } from "../lib/classify";
import { thresholdToRaw } from "../lib/normalize";
import { typeLabel } from "../lib/sensors";
import type { SensorView } from "../hooks/useSurfaceDetection";
import { IntensityBar, MiniStat, SurfaceSwatch, fmtPct, formatRaw, reflectanceFill } from "./ui";

type Props = {
  view: SensorView;
  mode: DetectionMode;
  source: DataSource | null;
  running: boolean;
  onChange: (id: string, patch: Partial<SensorConfig>) => void;
};

/**
 * Cartão de um sensor no teste rápido: nome e porta, valor atual, barra de
 * intensidade, superfície estimada, inversão, limiar e mín/máx observados.
 */
function SensorCardBase({ view, mode, source, running, onChange }: Props) {
  const { sensor, reflectance: r, color, estimate, stale, observed } = view;
  const swatchState = r.cls === "none" ? "none" : r.cls === "unknown" ? "unknown" : "ok";
  const isDigital = sensor.readingType === "digital";
  const rawThreshold = thresholdToRaw(sensor);

  let surfaceLabel = REFLECTANCE_LABEL[r.cls];
  let surfaceFill = reflectanceFill(r.cls, r.normalized);
  let colorState: "ok" | "unknown" | "none" = swatchState;
  if (mode === "color" && color) {
    surfaceLabel = color.label;
    surfaceFill = color.swatch ?? "transparent";
    colorState = color.cls === "none" ? "none" : color.swatch ? "ok" : "unknown";
  }

  return (
    <article
      aria-label={`Sensor ${sensor.name}, porta ${sensor.port}`}
      className={cn("flex flex-col gap-2.5 rounded-lg border bg-base-100 p-3 transition-colors", stale ? "border-dashed border-base-300" : "border-base-300")}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-bold">{sensor.name}</h3>
          <p className="flex flex-wrap items-center gap-1 pt-0.5">
            <ToolBadge className="font-mono">{sensor.port}</ToolBadge>
            <ToolBadge tone="paper">{typeLabel(sensor.readingType)}</ToolBadge>
          </p>
        </div>
        {stale ? (
          <ToolBadge tone="warning" dot>
            Sem leitura
          </ToolBadge>
        ) : !running ? (
          <ToolBadge tone="ink">Pausado</ToolBadge>
        ) : source === "demo" ? (
          <ToolBadge tone="accent" dot>
            Simulado
          </ToolBadge>
        ) : (
          <ToolBadge tone="success" dot>
            Ao vivo
          </ToolBadge>
        )}
      </header>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-base-content/45">Valor bruto</p>
          <p className="truncate font-mono text-2xl font-bold tabular-nums leading-none tracking-tight" aria-live="off">
            {formatRaw(view.value)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-base-content/45">Normalizado</p>
          <p className="font-mono text-base font-semibold tabular-nums">{fmtPct(r.normalized)}</p>
        </div>
      </div>

      <IntensityBar value={r.normalized} threshold={sensor.threshold} band={sensor.band} muted={stale} />

      <div className="flex items-center gap-2.5 rounded-md bg-base-200/60 px-2 py-1.5">
        <SurfaceSwatch fill={surfaceFill} state={colorState} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{surfaceLabel}</p>
          <p className="truncate text-[11px] text-base-content/55">
            {mode === "color" && color ? (
              color.ambiguousWith.length ? (
                <>Pode ser {color.ambiguousWith.join(" ou ")}</>
              ) : color.reflectanceOnly ? (
                "Sensor sem RGB: só refletância"
              ) : color.cls === "none" ? (
                "Aguardando leitura"
              ) : color.calibrated ? (
                "Pela calibração"
              ) : (
                "Regra padrão (sem calibração)"
              )
            ) : estimate.ambiguous ? (
              <>Ambíguo: {estimate.matches.map((m) => m.name).join(" ou ")}</>
            ) : estimate.matches.length === 1 ? (
              <>≈ {estimate.matches[0].name} (estimado)</>
            ) : r.logical == null ? (
              r.cls === "unknown" ? "Fora da faixa calibrada" : "Aguardando leitura"
            ) : (
              <>Estado lógico {r.logical} · {r.logical ? "linha" : "fundo"}</>
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="Mín. observado" value={observed ? formatRaw(observed.min) : "—"} />
        <MiniStat label="Máx. observado" value={observed ? formatRaw(observed.max) : "—"} />
      </div>

      <div className="space-y-2 border-t border-base-300 pt-2.5">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-[13px]">
          <span className="flex items-center gap-1.5 text-base-content/80">
            <FlipHorizontal2 size={14} className="text-base-content/50" /> Inverter leitura
          </span>
          <input type="checkbox" className="toggle toggle-primary toggle-xs" checked={sensor.invert} onChange={(e) => onChange(sensor.id, { invert: e.target.checked })} />
        </label>
        {!isDigital && (
          <label className="block">
            <span className="flex items-baseline justify-between text-[12px] text-base-content/65">
              <span>Limiar</span>
              <span className="font-mono tabular-nums">
                {sensor.threshold.toFixed(0)}% · bruto {Math.round(rawThreshold)}
              </span>
            </span>
            <input
              type="range"
              min={1}
              max={99}
              step={1}
              value={sensor.threshold}
              onChange={(e) => onChange(sensor.id, { threshold: Number(e.target.value) })}
              className="range range-primary range-xs mt-1 w-full"
              aria-label={`Limiar de ${sensor.name}`}
            />
          </label>
        )}
      </div>
    </article>
  );
}

export const SensorCard = memo(SensorCardBase);
