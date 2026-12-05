"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useReducedMotion } from "@/components/stage";

import type { Attempt, AttemptStatus } from "../types";
import { formatDuration } from "../lib/presets";
import { STATUS_META } from "./ui";

/* Cores dos tokens do tema: funcionam no claro e no escuro sem ler CSS. */
const FILL: Record<AttemptStatus, string> = {
  success: "var(--color-success)",
  failure: "var(--color-error)",
  incomplete: "var(--color-warning)",
};
const AXIS = { fontSize: 11, fill: "color-mix(in oklab, var(--color-base-content) 60%, transparent)" };
const GRID = "color-mix(in oklab, var(--color-base-content) 10%, transparent)";

type Row = { n: number; seconds: number; status: AttemptStatus; best: boolean; label: string };

/** Barras com o tempo de cada tentativa, linha da meta, falhas destacadas e o melhor tempo marcado. */
export function AttemptsChart({ attempts, targetMs, bestId }: { attempts: readonly Attempt[]; targetMs: number | null; bestId: string | null }) {
  const reduced = useReducedMotion();
  const data: Row[] = attempts.map((a, i) => ({
    n: i + 1,
    seconds: a.durationMs / 1000,
    status: a.status,
    best: a.id === bestId,
    label: a.id === bestId ? "★" : "",
  }));
  const max = Math.max(...data.map((d) => d.seconds), targetMs ? targetMs / 1000 : 0);

  return (
    <figure className="m-0">
      <div className="h-64 w-full" role="img" aria-label={`Gráfico de barras com o tempo de ${attempts.length} tentativas${targetMs ? ` e a meta de ${formatDuration(targetMs)}` : ""}. Os valores estão na lista de tentativas.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 8, bottom: 4, left: -12 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="n" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={8} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} domain={[0, Math.ceil(max * 1.12) || 1]} tickFormatter={(v: number) => `${v}s`} />
            <Tooltip
              cursor={{ fill: "color-mix(in oklab, var(--color-base-content) 6%, transparent)" }}
              content={({ active, payload }) => {
                const row = active && payload?.[0]?.payload ? (payload[0].payload as Row) : null;
                if (!row) return null;
                return (
                  <div className="rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-xs shadow-md">
                    <p className="font-bold">Tentativa #{row.n}</p>
                    <p className="font-mono tabular-nums">{formatDuration(row.seconds * 1000)}</p>
                    <p className={STATUS_META[row.status].cls}>
                      {STATUS_META[row.status].label}
                      {row.best ? " · melhor tempo" : ""}
                    </p>
                  </div>
                );
              }}
            />
            {targetMs != null && (
              <ReferenceLine
                y={targetMs / 1000}
                stroke="var(--color-primary)"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{ value: `Meta ${formatDuration(targetMs)}`, position: "insideTopRight", fill: "var(--color-primary)", fontSize: 11, fontWeight: 700 }}
              />
            )}
            <Bar dataKey="seconds" radius={[3, 3, 0, 0]} isAnimationActive={!reduced} animationDuration={350}>
              {data.map((d) => (
                <Cell
                  key={d.n}
                  fill={FILL[d.status]}
                  fillOpacity={d.status === "success" ? 0.85 : 0.75}
                  stroke={d.best ? "var(--color-base-content)" : undefined}
                  strokeWidth={d.best ? 2 : 0}
                />
              ))}
              <LabelList dataKey="label" position="top" style={{ fill: "var(--color-base-content)", fontSize: 13, fontWeight: 900 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-base-content/60">
        {(Object.keys(FILL) as AttemptStatus[])
          .filter((s) => attempts.some((a) => a.status === s))
          .map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: FILL[s] }} aria-hidden />
              {STATUS_META[s].label}
            </span>
          ))}
        {bestId && <span>★ melhor tempo</span>}
        {targetMs != null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-2 border-dashed border-primary" aria-hidden /> meta
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Distribuição dos motivos de falha informados (barras horizontais). */
export function ReasonsChart({ reasons }: { reasons: readonly { label: string; count: number }[] }) {
  const reduced = useReducedMotion();
  const height = Math.max(120, reasons.length * 34 + 24);
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={`Motivos de falha: ${reasons.map((r) => `${r.label}, ${r.count}`).join("; ")}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={reasons as { label: string; count: number }[]} layout="vertical" margin={{ top: 4, right: 28, bottom: 4, left: 4 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" tick={AXIS} tickLine={false} axisLine={false} width={140} />
          <Bar dataKey="count" fill="var(--color-error)" fillOpacity={0.75} radius={[0, 3, 3, 0]} barSize={18} isAnimationActive={!reduced} animationDuration={350}>
            <LabelList dataKey="count" position="right" style={{ fill: "var(--color-base-content)", fontSize: 12, fontWeight: 700 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
