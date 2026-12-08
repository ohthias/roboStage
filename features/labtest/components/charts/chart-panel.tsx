"use client";

import type { ComponentType, ReactNode } from "react";
import {
  ChartArea,
  ChartBar,
  ChartColumn,
  ChartColumnStacked,
  ChartLine,
  ChartPie,
  ChartScatter,
  ChartSpline,
  Donut,
  Radar,
  type LucideProps,
} from "lucide-react";
import { BarChart3 } from "lucide-react";
import { InlineAlert, Segmented, ToolSwitch } from "@/components/stage/tool/Tool";

export type SeriesChartType =
  | "line"
  | "area"
  | "bar"
  | "stacked"
  | "step"
  | "scatter"
  | "radar";

export type CategoryChartType =
  | "bar"
  | "hbar"
  | "line"
  | "area"
  | "radar"
  | "pie"
  | "donut";

export const CHART_TYPE_META: Record<
  SeriesChartType | CategoryChartType,
  { label: string; icon: ComponentType<LucideProps> }
> = {
  line: { label: "Linha", icon: ChartLine },
  area: { label: "Área", icon: ChartArea },
  bar: { label: "Barras", icon: ChartColumn },
  hbar: { label: "Barras horizontais", icon: ChartBar },
  stacked: { label: "Barras empilhadas", icon: ChartColumnStacked },
  step: { label: "Degraus", icon: ChartSpline },
  scatter: { label: "Dispersão", icon: ChartScatter },
  radar: { label: "Radar", icon: Radar },
  pie: { label: "Pizza", icon: ChartPie },
  donut: { label: "Rosca", icon: Donut },
};

/** Tipo de gráfico — Segmented do kit, só com ícones; o motivo de um tipo desligado vai na dica. */
export function ChartTypePicker<T extends string>({
  value,
  options,
  disabled,
  onChange,
}: {
  value: T;
  options: T[];
  /** Tipos que existem mas não fazem sentido com os dados atuais. */
  disabled?: Partial<Record<T, string>>;
  onChange: (value: T) => void;
}) {
  if (options.length < 2) return null;
  return (
    <Segmented<T>
      label="Tipo de gráfico"
      size="xs"
      value={value}
      onChange={onChange}
      options={options.map((type) => {
        const meta = CHART_TYPE_META[type as keyof typeof CHART_TYPE_META];
        const Icon = meta.icon;
        const reason = disabled?.[type];
        return { value: type, icon: <Icon />, title: reason ? `${meta.label} — ${reason}` : meta.label, disabled: Boolean(reason) };
      })}
    />
  );
}

/** Opção do gráfico (rótulos, média, normalizar) — ToolSwitch do kit. */
export function OptionToggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <ToolSwitch
      label={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="flex-row-reverse justify-end gap-2 py-0 text-xs [&>span]:text-base-content/65"
    />
  );
}

/**
 * Legenda clicável (≥ 2 séries). O texto fica na cor de texto; a cor da série
 * só aparece no marcador — identidade nunca depende só da cor.
 */
export function SeriesLegend({
  items,
  hidden,
  onToggle,
}: {
  items: { key: string; label: string; unit?: string | null; color: string }[];
  hidden: Set<string>;
  onToggle: (key: string) => void;
}) {
  if (items.length < 2) return null;

  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Séries">
      {items.map((item) => {
        const off = hidden.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onToggle(item.key)}
            aria-pressed={!off}
            title={off ? "Mostrar série" : "Ocultar série"}
            className={`inline-flex h-6 items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2 text-[11px] font-semibold text-base-content/80 transition-[opacity,border-color] duration-[var(--duration-fast)] hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-primary ${
              off ? "opacity-45 line-through" : ""
            }`}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
            {item.unit ? <span className="font-normal text-base-content/45">{item.unit}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Estado vazio de gráfico (mesmo visual em todos). */
export function ChartEmpty({ children = "Sem dados para mostrar.", height = 160 }: { children?: ReactNode; height?: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-base-300 px-4 text-center text-xs text-base-content/50"
      style={{ minHeight: height }}
    >
      <BarChart3 className="size-5 text-base-content/25" />
      {children}
    </div>
  );
}

/**
 * Resumo numérico sob o gráfico (média, mín, máx…). Texto em cor de texto;
 * a cor da série só no marcador, na mesma ordem das séries do gráfico.
 */
export function ChartSummary({
  items,
}: {
  items: { key: string; label: string; color?: string; parts: { label: string; value: ReactNode }[] }[];
}) {
  if (!items.length) return null;
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Resumo">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 flex-col gap-1 rounded-md border border-base-300 bg-base-200/30 px-2.5 py-1.5">
          <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-base-content/80">
            {item.color && <span className="size-2 shrink-0 rounded-full" style={{ background: item.color }} />}
            <span className="truncate">{item.label}</span>
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-base-content/55">
            {item.parts.map((part) => (
              <span key={part.label}>
                {part.label} <b className="font-mono font-semibold tabular-nums text-base-content">{part.value}</b>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Aviso dentro do gráfico (ex.: unidades misturadas no mesmo eixo). */
export function ChartNote({ children }: { children: ReactNode }) {
  return (
    <InlineAlert type="warning" className="px-2 py-1 [&_svg]:size-3.5">
      <span className="text-xs">{children}</span>
    </InlineAlert>
  );
}

/**
 * Moldura dos gráficos — mesma caixa do Panel do kit ferramenta (borda fina,
 * raio pequeno, cabeçalho com ícone, título e subtítulo; ações à direita).
 * `bare` tira a moldura para uso dentro de outro card.
 */
export function ChartPanel({
  icon: Icon,
  title,
  subtitle,
  actions,
  footer,
  bare,
  children,
}: {
  /** Sem moldura de card (para uso dentro de outro card). */
  bare?: boolean;
  icon?: ComponentType<LucideProps>;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  if (bare) {
    return (
      <div className="flex flex-col gap-3">
        {actions && (
          <div className="flex justify-end" data-export-ignore="true">
            {actions}
          </div>
        )}
        {children}
        {footer}
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100 motion-safe:animate-rise">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-base-300 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && (
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Icon className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="truncate text-[13px] font-bold leading-tight">{title}</h3>
            {subtitle && <p className="truncate text-[11px] text-base-content/55">{subtitle}</p>}
          </div>
        </div>
        {actions && <div data-export-ignore="true">{actions}</div>}
      </header>
      <div className="flex flex-col gap-3 p-3 sm:p-4">
        {children}
        {footer}
      </div>
    </section>
  );
}
