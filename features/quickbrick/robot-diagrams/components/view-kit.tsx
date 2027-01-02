"use client";

/** Peças comuns das visualizações. */
import { cn } from "@robostage/stageui/lib";
import { trendOf, trendText, type Evolution, type Metric } from "../lib/evolution";
import { fmt } from "../lib/shared";

export const Empty = ({ children }: { children: string }) => <p className="py-6 text-center text-sm text-base-content/75">{children}</p>;
export const th = "border-b border-base-300 px-2 py-1.5 text-left text-[13px] font-semibold";
export const td = "border-b border-base-300 px-2 py-1.5 text-sm";
export const right = "text-right tabular-nums";

export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const CHART = { w: 340, h: 132, l: 40, r: 14, t: 18, b: 22 };
/** Um gráfico por medida: cada uma tem a sua unidade, e duas escalas no mesmo eixo enganam. */
export function MetricChart({ evolution: e, metric: m }: { evolution: Evolution; metric: Metric }) {
  const t = trendOf(e, m);
  if (!t) return null;
  const values = t.points.map((p) => p.value);
  let [lo, hi] = [Math.min(...values), Math.max(...values)];
  if (lo === hi) [lo, hi] = [lo - 1, hi + 1];
  const pad = (hi - lo) * 0.15;
  const n = Math.max(1, e.entries.length - 1);
  const x = (i: number) => CHART.l + (i / n) * (CHART.w - CHART.l - CHART.r);
  const y = (v: number) => CHART.t + (1 - (v - lo + pad) / (hi - lo + pad * 2)) * (CHART.h - CHART.t - CHART.b);
  const last = t.points.at(-1)!;
  return (
    <figure className="m-0 break-inside-avoid">
      <figcaption>
        <span className="block text-sm font-bold">{m.name || "Medida"}</span>
        <span className="block text-[13px] text-base-content/80">{trendText(m, t)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} className="mt-1 h-auto w-full" role="img" aria-label={`${m.name}: ${t.points.map((p) => `${p.entry.label} ${fmt(p.value)}`).join(", ")}`}>
        {[lo, hi].map((v) => (
          <g key={v}>
            <line x1={CHART.l} x2={CHART.w - CHART.r} y1={y(v)} y2={y(v)} className="stroke-base-300" />
            <text x={CHART.l - 6} y={y(v) + 4} fontSize={11} textAnchor="end" className="fill-base-content/80">
              {fmt(v)}
            </text>
          </g>
        ))}
        <polyline points={t.points.map((p) => `${x(p.index)},${y(p.value)}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-secondary" />
        {t.points.map((p) => (
          <circle key={p.entry.id} cx={x(p.index)} cy={y(p.value)} r={p.value === t.best ? 5 : 4} strokeWidth={2} className={cn("stroke-base-100", p.value === t.best ? "fill-success" : "fill-secondary")}>
            <title>{`${p.entry.label}: ${fmt(p.value)} ${m.unit}`}</title>
          </circle>
        ))}
        <text x={x(last.index)} y={y(last.value) - 9} fontSize={12} fontWeight={700} textAnchor={last.index === n && n > 0 ? "end" : "middle"} className="fill-base-content">
          {fmt(last.value)}
        </text>
        {t.points.length > 1 &&
          [t.points[0], last].map((p, i) => (
            <text key={i} x={x(p.index)} y={CHART.h - 5} fontSize={11} textAnchor={i ? "end" : "start"} className="fill-base-content/80">
              {cut(p.entry.label, 18)}
            </text>
          ))}
      </svg>
    </figure>
  );
}
