"use client";

import { useMemo, useState } from "react";
import { Eraser, Pause, Play } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Segmented, ToolButton, ToolSwitch } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { SensorConfig } from "../types";
import { normalize } from "../lib/normalize";
import { HISTORY_LIMIT, type HistorySample } from "../hooks/useSensorReadings";
import { SERIES_COLORS, fmtNum, seriesDash } from "./ui";

type Props = {
  sensors: SensorConfig[];
  history: HistorySample[];
  onClear: () => void;
};

const STABILITY_WINDOW = 60;

/**
 * Gráfico de linhas em tempo real (painel secundário). Guarda no máximo
 * HISTORY_LIMIT pontos; pausar congela a imagem sem parar a coleta.
 */
export default function LiveReadingsChart({ sensors, history, onClear }: Props) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [frozen, setFrozen] = useState<HistorySample[] | null>(null);
  const [scale, setScale] = useState<"normalized" | "raw">("normalized");
  const [showThreshold, setShowThreshold] = useState(true);
  const source = frozen ?? history;

  const color = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];

  const { data, stability } = useMemo(() => {
    const last = source.at(-1)?.t ?? 0;
    const rows = source.map((h) => {
      const row: Record<string, number | null> = { t: (h.t - last) / 1000 };
      for (const s of sensors) {
        const raw = h.values[s.port];
        row[s.id] = raw == null ? null : scale === "raw" ? raw : normalize(raw, s);
      }
      return row;
    });
    const stability: Record<string, number | null> = {};
    const tail = rows.slice(-STABILITY_WINDOW);
    for (const s of sensors) {
      const xs = tail.map((r) => r[s.id]).filter((v): v is number => v != null);
      if (xs.length < 5) {
        stability[s.id] = null;
        continue;
      }
      const m = xs.reduce((a, b) => a + b, 0) / xs.length;
      stability[s.id] = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
    }
    return { data: rows, stability };
  }, [source, sensors, scale]);

  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <ToolButton size="sm" icon={frozen ? <Play /> : <Pause />} onClick={() => setFrozen(frozen ? null : history.slice())} active={!!frozen}>
          {frozen ? "Retomar gráfico" : "Pausar gráfico"}
        </ToolButton>
        <ToolButton size="sm" icon={<Eraser />} onClick={() => { setFrozen(null); onClear(); }}>
          Limpar histórico
        </ToolButton>
        <Segmented<"normalized" | "raw">
          size="xs"
          label="Escala"
          value={scale}
          onChange={setScale}
          options={[
            { value: "normalized", label: "Normalizado %" },
            { value: "raw", label: "Bruto" },
          ]}
        />
        <ToolSwitch label="Mostrar limiares" checked={showThreshold && scale === "normalized"} onChange={setShowThreshold} className="py-0" />
        <span className="ml-auto text-[11px] text-base-content/50">
          {source.length} de {HISTORY_LIMIT} pontos{frozen ? " · congelado" : ""}
        </span>
      </div>

      {/* Legenda: liga/desliga cada sensor e mostra a estabilidade (desvio padrão recente). */}
      <ul className="flex flex-wrap gap-1.5" aria-label="Sensores no gráfico">
        {sensors.map((s, i) => {
          const off = hidden.has(s.id);
          const sd = stability[s.id];
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={!off}
                onClick={() => toggle(s.id)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  off ? "border-base-300 text-base-content/40" : "border-base-300 bg-base-100 text-base-content",
                )}
                title={off ? `Mostrar ${s.name}` : `Ocultar ${s.name}`}
              >
                <svg width="16" height="6" aria-hidden>
                  <line x1="1" y1="3" x2="15" y2="3" stroke={off ? "currentColor" : color(i)} strokeWidth="2" strokeDasharray={seriesDash(i)} strokeLinecap="round" />
                </svg>
                <span className={cn("font-semibold", off && "line-through")}>{s.name}</span>
                <span className="font-mono text-base-content/50">
                  σ {sd == null ? "—" : fmtNum(sd, 1)}
                  {scale === "normalized" ? "%" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-base-content/50">σ é o desvio padrão das últimas {STABILITY_WINDOW} leituras: quanto menor, mais estável o sensor parado sobre a mesma superfície.</p>

      <div className="h-64 w-full rounded-lg border border-base-300 bg-base-100 p-2 text-base-content sm:h-72">
        {data.length < 2 ? (
          <div className="grid h-full place-items-center text-[13px] text-base-content/50">Aguardando leituras para desenhar o gráfico.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
              <CartesianGrid stroke="currentColor" strokeOpacity={0.08} vertical={false} />
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", 0]}
                tickFormatter={(v: number) => `${v.toFixed(0)} s`}
                stroke="currentColor"
                strokeOpacity={0.3}
                tick={{ fill: "currentColor", fillOpacity: 0.55, fontSize: 11 }}
                tickLine={false}
              />
              <YAxis
                domain={scale === "normalized" ? [0, 100] : ["auto", "auto"]}
                width={44}
                stroke="currentColor"
                strokeOpacity={0.3}
                tick={{ fill: "currentColor", fillOpacity: 0.55, fontSize: 11 }}
                tickLine={false}
                tickFormatter={(v: number) => (scale === "normalized" ? `${v}%` : String(v))}
              />
              <Tooltip
                isAnimationActive={false}
                cursor={{ stroke: "currentColor", strokeOpacity: 0.3 }}
                contentStyle={{ background: "var(--color-base-100)", border: "1px solid var(--color-base-300)", borderRadius: 8, fontSize: 12, color: "var(--color-base-content)" }}
                labelFormatter={(v) => `${Number(v).toFixed(2)} s`}
                formatter={(v, name) => {
                  const s = sensors.find((x) => x.id === name);
                  const n = typeof v === "number" ? (scale === "normalized" ? `${v.toFixed(1)}%` : String(Math.round(v))) : "—";
                  return [n, s ? `${s.name} (${s.port})` : String(name)];
                }}
              />
              {showThreshold &&
                scale === "normalized" &&
                sensors.map((s, i) =>
                  hidden.has(s.id) ? null : <ReferenceLine key={`th-${s.id}`} y={s.threshold} stroke={color(i)} strokeOpacity={0.55} strokeDasharray="2 4" ifOverflow="hidden" />,
                )}
              {sensors.map((s, i) =>
                hidden.has(s.id) ? null : (
                  <Line key={s.id} dataKey={s.id} name={s.id} type="linear" dot={false} stroke={color(i)} strokeWidth={2} strokeDasharray={seriesDash(i)} isAnimationActive={false} connectNulls={false} />
                ),
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
