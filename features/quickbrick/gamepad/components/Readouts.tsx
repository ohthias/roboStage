"use client";

import { cn } from "@/components/stage";
import type { PadFrame } from "../types";
import { applyDeadzone, type StickStats, SECTORS } from "../lib/diagnostics";

const fmt = (n: number) => (n >= 0 ? "+" : "−") + Math.abs(n).toFixed(2);

/**
 * Área circular do analógico: ponto bruto (cheio), ponto após a deadzone
 * (anel) e, opcionalmente, o alcance já observado por setor.
 */
export function StickPad({
  label,
  value,
  deadzone,
  stats,
  size = 148,
}: {
  label: string;
  value: { x: number; y: number };
  deadzone: number;
  stats?: StickStats;
  size?: number;
}) {
  const adj = applyDeadzone(value, deadzone);
  const R = 60;
  const c = 70;
  const mag = Math.hypot(value.x, value.y);
  const reachPts = stats
    ? stats.reach
        .map((r, i) => {
          const a = ((i + 0.5) / SECTORS) * Math.PI * 2;
          const m = Math.min(1.05, r) * R;
          return `${c + Math.cos(a) * m},${c + Math.sin(a) * m}`;
        })
        .join(" ")
    : null;
  return (
    <figure className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 140 140" width={size} height={size} role="img" aria-label={`${label}: X ${value.x.toFixed(2)}, Y ${value.y.toFixed(2)}`}>
        <circle cx={c} cy={c} r={R} fill="var(--color-base-200)" stroke="var(--color-base-300)" strokeWidth={2} />
        <circle cx={c} cy={c} r={R * deadzone} fill="var(--color-warning)" fillOpacity={0.18} stroke="var(--color-warning)" strokeOpacity={0.6} strokeDasharray="3 3" />
        <line x1={c - R} y1={c} x2={c + R} y2={c} stroke="var(--color-base-300)" />
        <line x1={c} y1={c - R} x2={c} y2={c + R} stroke="var(--color-base-300)" />
        {reachPts && stats && stats.maxMag > 0.05 && <polygon points={reachPts} fill="var(--color-success)" fillOpacity={0.12} stroke="var(--color-success)" strokeOpacity={0.6} strokeWidth={1.5} />}
        {mag > 0.01 && <line x1={c} y1={c} x2={c + value.x * R} y2={c + value.y * R} stroke="var(--color-primary)" strokeOpacity={0.45} strokeWidth={2} />}
        <circle cx={c + adj.x * R} cy={c + adj.y * R} r={9} fill="none" stroke="var(--color-secondary)" strokeWidth={2.5} />
        <circle cx={c + value.x * R} cy={c + value.y * R} r={5.5} fill="var(--color-primary)" />
      </svg>
      <figcaption className="text-center">
        <span className="block text-[12px] font-bold">{label}</span>
        <span className="block font-mono text-[11px] tabular-nums text-base-content/70">
          X {fmt(value.x)} · Y {fmt(value.y)}
        </span>
        <span className="block font-mono text-[10px] tabular-nums text-secondary">
          c/ deadzone X {fmt(adj.x)} · Y {fmt(adj.y)}
        </span>
        <span className="block font-mono text-[10px] tabular-nums text-base-content/50">intensidade {Math.round(Math.min(1, mag) * 100)}%</span>
      </figcaption>
    </figure>
  );
}

export function TriggerBar({ label, value, max }: { label: string; value: number; max?: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="w-full">
      <div className="mb-1 flex items-baseline justify-between text-[12px]">
        <span className="font-bold">{label}</span>
        <span className="font-mono tabular-nums text-base-content/70">{pct}%</span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-base-200" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-75 ease-linear motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        {max != null && max > 0 && <span className="absolute inset-y-0 w-0.5 bg-success" style={{ left: `calc(${Math.min(100, max * 100)}% - 1px)` }} title={`Máximo observado: ${Math.round(max * 100)}%`} />}
      </div>
    </div>
  );
}

/** Controles fora do mapeamento padrão: lista os botões e eixos sem presumir posição física. */
export function GenericPad({ pad }: { pad: PadFrame }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Botões ({pad.buttons.length})</p>
        <ul className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          {pad.buttons.map((b, i) => (
            <li
              key={i}
              className={cn(
                "grid h-10 place-items-center rounded-md border font-mono text-[12px] font-bold transition-colors duration-75",
                b.pressed ? "border-primary bg-primary text-primary-content" : b.value > 0 ? "border-primary/40 bg-primary/10" : "border-base-300 bg-base-100",
              )}
              aria-label={`Botão ${i}${b.pressed ? " pressionado" : ""}`}
            >
              {i}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Eixos ({pad.axes.length})</p>
        <ul className="space-y-1.5">
          {pad.axes.map((v, i) => (
            <li key={i} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-2 text-[12px]">
              <span className="font-mono">eixo {i}</span>
              <span className="relative h-2.5 rounded-full bg-base-200">
                <span className="absolute inset-y-0 left-1/2 w-px bg-base-content/30" />
                <span
                  className="absolute inset-y-0 rounded-full bg-primary"
                  style={v >= 0 ? { left: "50%", width: `${v * 50}%` } : { right: "50%", width: `${-v * 50}%` }}
                />
              </span>
              <span className="text-right font-mono tabular-nums">{v.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function RawValues({ pad }: { pad: PadFrame }) {
  return (
    <details className="group rounded-lg border border-base-300 bg-base-100">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[13px] font-semibold">
        <span className="font-mono text-base-content/50 group-open:rotate-90 motion-safe:transition-transform">›</span>
        Valores brutos da Gamepad API
      </summary>
      <div className="grid gap-3 border-t border-base-300 p-3 font-mono text-[11px] sm:grid-cols-2">
        <dl className="space-y-0.5">
          <div className="flex justify-between gap-2">
            <dt className="text-base-content/50">id</dt>
            <dd className="truncate" title={pad.id}>
              {pad.id}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-base-content/50">index</dt>
            <dd>{pad.index}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-base-content/50">mapping</dt>
            <dd>{pad.mapping || '""'}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-base-content/50">timestamp</dt>
            <dd>{pad.timestamp.toFixed(0)}</dd>
          </div>
          {pad.axes.map((v, i) => (
            <div key={i} className="flex justify-between gap-2">
              <dt className="text-base-content/50">axes[{i}]</dt>
              <dd className="tabular-nums">{v.toFixed(3)}</dd>
            </div>
          ))}
        </dl>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5">
          {pad.buttons.map((b, i) => (
            <div key={i} className={cn("flex justify-between gap-2", b.pressed && "font-bold text-primary")}>
              <dt className="text-base-content/50">buttons[{i}]</dt>
              <dd className="tabular-nums">{b.value.toFixed(2)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}
