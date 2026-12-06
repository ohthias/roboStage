"use client";

import { useState, type ComponentProps } from "react";
import { ToolInput } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { RawValue, ReflectanceClass } from "../types";
import { COLOR_SWATCH } from "../lib/classify";

/**
 * Paleta categórica das séries (ordem fixa, validada para daltonismo nos
 * pares vizinhos). Do 9º sensor em diante a cor se repete com traço
 * tracejado: a identidade nunca depende só da cor.
 */
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const seriesDash = (i: number) => (i >= SERIES_COLORS.length ? "5 3" : undefined);
export const seriesColor = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];

/** Cor física de exibição de uma classe de refletância (representa o chão, igual nos dois temas). */
export function reflectanceFill(cls: ReflectanceClass, normalized: number | null): string {
  switch (cls) {
    case "light":
      return COLOR_SWATCH.white;
    case "dark":
      return COLOR_SWATCH.black;
    case "intermediate":
      return `color-mix(in oklab, ${COLOR_SWATCH.black} ${Math.round(normalized ?? 50)}%, ${COLOR_SWATCH.white})`;
    default:
      return "transparent";
  }
}

export function formatRaw(v: RawValue | null | undefined): string {
  if (v == null) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toFixed(1);
  if (Array.isArray(v)) return v.join(" · ");
  return v;
}

export const fmtPct = (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(0)}%`);
export const fmtNum = (v: number, digits = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** Quadrado que mostra a superfície detectada (ou um padrão tracejado quando não há leitura). */
export function SurfaceSwatch({ fill, state, size = "md", className }: { fill: string; state: "ok" | "unknown" | "none"; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = { sm: "size-4", md: "size-7", lg: "size-10" }[size];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block shrink-0 rounded-md border",
        s,
        state === "ok" && "border-base-content/20",
        state === "unknown" && "border-warning bg-[repeating-linear-gradient(45deg,transparent_0_3px,color-mix(in_oklab,var(--color-warning)_45%,transparent)_3px_6px)]",
        state === "none" && "border-dashed border-base-content/30",
        className,
      )}
      style={state === "ok" ? { background: fill } : undefined}
    />
  );
}

/**
 * Barra de intensidade 0–100 (0 claro, 100 escuro). Mostra o limiar e a
 * faixa intermediária em volta dele.
 */
export function IntensityBar({ value, threshold, band, muted, className }: { value: number | null; threshold: number; band: number; muted?: boolean; className?: string }) {
  const v = value ?? 0;
  return (
    <div className={cn("relative h-3 w-full overflow-hidden rounded-sm border border-base-300 bg-base-200", className)} role="presentation">
      {band > 0 && (
        <span
          className="absolute inset-y-0 bg-[repeating-linear-gradient(90deg,transparent_0_2px,color-mix(in_oklab,var(--color-base-content)_12%,transparent)_2px_4px)]"
          style={{ left: `${Math.max(0, threshold - band)}%`, width: `${Math.min(100, threshold + band) - Math.max(0, threshold - band)}%` }}
        />
      )}
      <span
        className={cn("absolute inset-y-0 left-0 transition-[width] duration-100", muted && "opacity-30")}
        style={{ width: `${value == null ? 0 : v}%`, background: `color-mix(in oklab, ${COLOR_SWATCH.black} ${Math.round(25 + v * 0.75)}%, ${COLOR_SWATCH.white})` }}
      />
      <span className="absolute inset-y-[-2px] w-0.5 -translate-x-1/2 bg-primary" style={{ left: `${threshold}%` }} title={`Limiar: ${threshold}%`} />
    </div>
  );
}

/** Rótulo curto de campo numérico, com unidade. */
export function MiniStat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-base-content/45">{label}</p>
      <p className="truncate font-mono text-[13px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/**
 * Campo numérico que aceita digitação parcial ("-", "1,") sem pular de
 * volta: só confirma quando o texto vira um número válido.
 */
export function NumberField({
  value,
  onValue,
  min,
  max,
  ...rest
}: Omit<ComponentProps<typeof ToolInput>, "value" | "onChange" | "type" | "min" | "max"> & { value: number; onValue: (v: number) => void; min?: number; max?: number }) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const commit = (t: string) => {
    const n = Number(t.replace(",", "."));
    if (t.trim() === "" || !Number.isFinite(n)) return;
    onValue(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
  };
  return (
    <ToolInput
      {...rest}
      type="text"
      inputMode="decimal"
      value={focused ? text : String(value)}
      onFocus={() => {
        setText(String(value));
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        setText(e.target.value);
        commit(e.target.value);
      }}
    />
  );
}
