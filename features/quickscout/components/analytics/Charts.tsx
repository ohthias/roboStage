"use client";

/**
 * Gráficos do QuickScout (Recharts). Importados sob demanda (next/dynamic)
 * para não pesar no carregamento inicial. Cores pelos tokens do tema.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PALETTE = ["var(--color-primary)", "var(--color-secondary)", "var(--color-accent)", "var(--color-success)"];
const tick = { fontSize: 11, fill: "currentColor" };
const tooltipStyle = { fontSize: 12, background: "var(--color-base-100)", border: "1px solid var(--color-base-300)", borderRadius: 8, color: "var(--color-base-content)" };

export function SeriesChart({ data, height = 150 }: { data: { key: string; alliance: number; opponent: number }[]; height?: number }) {
  return (
    <div style={{ height }} className="text-base-content/60">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-base-300)" />
          <XAxis dataKey="key" tick={tick} />
          <YAxis tick={tick} />
          <Tooltip contentStyle={tooltipStyle} />
          <Line type="monotone" dataKey="alliance" name="Aliança" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
          <Line type="monotone" dataKey="opponent" name="Adversário" stroke="var(--color-base-content)" strokeOpacity={0.35} strokeDasharray="3 3" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras horizontais com intervalo de ±1 erro padrão. */
export function RankBars({ data, height }: { data: { label: string; value: number; se?: number }[]; height?: number }) {
  const h = height ?? Math.max(160, data.length * 26 + 30);
  return (
    <div style={{ height: h }} className="text-base-content/60">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-base-300)" horizontal={false} />
          <XAxis type="number" tick={tick} />
          <YAxis type="category" dataKey="label" width={56} tick={tick} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => (typeof v === "number" ? v.toFixed(1) : String(v))} />
          <Bar dataKey="value" name="Valor" fill="var(--color-secondary)" isAnimationActive={false} radius={[0, 3, 3, 0]}>
            <ErrorBar dataKey="se" width={4} stroke="var(--color-base-content)" strokeOpacity={0.5} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Evolução por evento (perfil da equipe). */
export function EvolutionChart({ data, keys }: { data: Record<string, string | number | undefined>[]; keys: { key: string; label: string }[] }) {
  return (
    <div style={{ height: 220 }} className="text-base-content/60">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-base-300)" />
          <XAxis dataKey="label" tick={tick} />
          <YAxis tick={tick} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {keys.map((k, i) => (
            <Line key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Comparação de 2–4 equipes em barras agrupadas. */
export function CompareBars({ data, teams }: { data: Record<string, string | number | undefined>[]; teams: number[] }) {
  return (
    <div style={{ height: Math.max(220, data.length * 44) }} className="text-base-content/60">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-base-300)" horizontal={false} />
          <XAxis type="number" tick={tick} />
          <YAxis type="category" dataKey="metric" width={96} tick={tick} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => (typeof v === "number" ? v.toFixed(1) : String(v))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {teams.map((t, i) => (
            <Bar key={t} dataKey={String(t)} name={String(t)} fill={PALETTE[i % PALETTE.length]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Perfil em percentis (0–100) dentro do evento. */
export function CompareRadar({ data, teams }: { data: Record<string, string | number | undefined>[]; teams: number[] }) {
  return (
    <div style={{ height: 300 }} className="text-base-content/60">
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--color-base-300)" />
          <PolarAngleAxis dataKey="metric" tick={tick} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {teams.map((t, i) => (
            <Radar key={t} dataKey={String(t)} name={String(t)} stroke={PALETTE[i % PALETTE.length]} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.12} isAnimationActive={false} />
          ))}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
