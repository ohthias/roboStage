"use client";

import { useMemo } from "react";
import { Bar, BarChart, Brush, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { timelineBins } from "../lib/analysis";
import { formatTime } from "../lib/time";
import type { ClockKind, LogRecord, TimeUnit } from "../types";
import { fmtInt } from "./ui";

type Bin = ReturnType<typeof timelineBins>[number];

const COLORS = {
  errors: "var(--color-error)",
  warnings: "var(--color-warning)",
  other: "color-mix(in oklab, var(--color-base-content) 22%, transparent)",
};

/**
 * Linha do tempo da distribuição dos eventos (barras empilhadas por faixa).
 * Clique numa barra para abrir aquele trecho; com `brush`, arraste as
 * alças para recortar o intervalo.
 */
export default function Timeline({
  records,
  range,
  clock,
  unit,
  height = 150,
  brush,
  onPickRange,
}: {
  records: LogRecord[];
  range: { min: number; max: number };
  clock: ClockKind;
  unit: TimeUnit;
  height?: number;
  brush?: boolean;
  onPickRange?: (r: [number, number]) => void;
}) {
  const bins = useMemo(() => timelineBins(records, range, brush ? 80 : 60), [records, range, brush]);
  const fmt = (t: number) => formatTime(t, clock, unit);
  const peak = bins.reduce((a, b) => (b.errors + b.warnings + b.other > a.errors + a.warnings + a.other ? b : a), bins[0]);

  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Distribuição de {fmtInt(records.length)} registros entre {fmt(range.min)} e {fmt(range.max)}. Faixa com mais registros: {fmt(peak.start)} a {fmt(peak.end)}.
      </figcaption>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bins} margin={{ top: 4, right: 8, bottom: 0, left: -18 }} barCategoryGap={1}>
            <CartesianGrid vertical={false} stroke="var(--color-base-300)" strokeDasharray="3 3" />
            <XAxis dataKey="i" tickFormatter={(i: number) => fmt(bins[i]?.start ?? range.min)} tick={{ fontSize: 10, fill: "var(--color-base-content)", opacity: 0.55 }} tickLine={false} axisLine={{ stroke: "var(--color-base-300)" }} minTickGap={40} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--color-base-content)", opacity: 0.55 }} tickLine={false} axisLine={false} width={42} />
            <Tooltip cursor={{ fill: "var(--color-base-content)", opacity: 0.06 }} content={<BinTooltip fmt={fmt} />} />
            {(["other", "warnings", "errors"] as const).map((k, idx) => (
              <Bar
                key={k}
                dataKey={k}
                stackId="s"
                fill={COLORS[k]}
                stroke="var(--color-base-100)"
                strokeWidth={1}
                radius={idx === 2 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
                cursor={onPickRange && !brush ? "pointer" : undefined}
                onClick={onPickRange && !brush ? (_: unknown, i: number) => onPickRange([bins[i].start, bins[i].end]) : undefined}
              />
            ))}
            {brush && onPickRange && (
              <Brush
                dataKey="i"
                height={18}
                travellerWidth={8}
                stroke="var(--color-primary)"
                fill="var(--color-base-100)"
                tickFormatter={(i: number) => fmt(bins[i]?.start ?? range.min)}
                onChange={(r: { startIndex?: number; endIndex?: number }) => {
                  if (r.startIndex == null || r.endIndex == null) return;
                  onPickRange([bins[r.startIndex].start, bins[r.endIndex].end]);
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-base-content/60" aria-hidden>
        <Legend color={COLORS.errors} label="Erros e fatais" />
        <Legend color={COLORS.warnings} label="Avisos" />
        <Legend color={COLORS.other} label="Demais registros" />
      </div>
    </figure>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

function BinTooltip({ active, payload, fmt }: { active?: boolean; payload?: { payload: Bin }[]; fmt: (t: number) => string }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload;
  return (
    <div className="rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[11px] shadow-md">
      <p className="font-mono font-semibold">
        {fmt(b.start)} – {fmt(b.end)}
      </p>
      <p>Erros: {fmtInt(b.errors)}</p>
      <p>Avisos: {fmtInt(b.warnings)}</p>
      <p>Demais: {fmtInt(b.other)}</p>
    </div>
  );
}
