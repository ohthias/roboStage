"use client";

// Gráfico "por categoria": cada item (motor, dupla, resposta…) tem um valor.
// Tipos: barras, barras horizontais, linha, área, radar, pizza e rosca.

import { useMemo, useState, type ComponentType } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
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
import type { LucideProps } from "lucide-react";

import {
  formatNumber,
  type ChartSeries,
  type TooltipExtra,
} from "@/features/labtest/lib/chart-data";
import { CHART_MARKS as M, useChartTheme } from "./chart-theme";
import { ChartTooltip } from "./chart-tooltip";
import {
  ChartEmpty,
  ChartPanel,
  ChartTypePicker,
  OptionToggle,
  type CategoryChartType,
} from "./chart-panel";

export interface CategoryDatum {
  name: string;
  value: number;
  extras?: TooltipExtra[];
  /** Posição fixa na paleta (pizza): a cor segue a categoria, não a ordem. */
  colorIndex?: number;
}

/** Pizza/rosca: até 7 fatias com nome; o resto vira "Outros" (nunca recicla cor). */
const MAX_SLICES = 7;

const ALL_TYPES: CategoryChartType[] = [
  "bar",
  "hbar",
  "line",
  "area",
  "radar",
  "pie",
  "donut",
];

export function CategoryChartPanel({
  title,
  subtitle,
  icon,
  /** Nome e unidade do valor plotado (ex.: Rotação / RPM). */
  measure,
  data,
  defaultType = "bar",
  types = ALL_TYPES,
  height = 260,
  headerExtra,
  compact,
}: {
  compact?: boolean;
  title: string;
  subtitle?: string;
  icon?: ComponentType<LucideProps>;
  measure: ChartSeries;
  data: CategoryDatum[];
  defaultType?: CategoryChartType;
  types?: CategoryChartType[];
  height?: number;
  headerExtra?: React.ReactNode;
}) {
  const { ref, theme } = useChartTheme();
  const [type, setType] = useState<CategoryChartType>(defaultType);
  const [showLabels, setShowLabels] = useState(!compact);

  const disabled: Partial<Record<CategoryChartType, string>> = {};
  if (data.length < 3) disabled.radar = "precisa de 3 ou mais itens";
  if (data.some((item) => item.value < 0)) {
    disabled.pie = "não aceita valores negativos";
    disabled.donut = "não aceita valores negativos";
  }
  const effective = disabled[type] ? "bar" : type;

  const total = useMemo(
    () => data.reduce((sum, item) => sum + item.value, 0),
    [data],
  );
  const rows = useMemo(
    () => data.map((item) => ({ ...item, __extras: item.extras })),
    [data],
  );
  const isPie = effective === "pie" || effective === "donut";
  // Pizza: as maiores fatias com nome e o resto somado em "Outros".
  const slices = useMemo(() => {
    if (rows.length <= MAX_SLICES + 1) return rows;
    const sorted = [...rows].sort((a, b) => b.value - a.value);
    const rest = sorted.slice(MAX_SLICES);
    return [
      ...sorted.slice(0, MAX_SLICES),
      { name: `Outros (${rest.length})`, value: rest.reduce((sum, r) => sum + r.value, 0), extras: undefined, __extras: undefined, colorIndex: undefined },
    ];
  }, [rows]);
  // Barras, linha, área e radar medem UMA grandeza: uma cor só. Cores
  // diferentes por categoria só na pizza, onde a fatia é a identidade.
  const single = theme.series[0];
  const sliceColor = (index: number, name: string) => {
    if (name.startsWith("Outros (")) return theme.axis;
    const fixed = slices[index]?.colorIndex;
    return theme.series[(fixed ?? index) % theme.series.length];
  };
  const color = (_index: number) => single;
  const tickStyle = { fontSize: M.tick, fill: theme.axis };
  const labelProp = showLabels
    ? {
        position: "top" as const,
        fontSize: M.label,
        fill: theme.axis,
        formatter: (v: unknown) => (typeof v === "number" ? formatNumber(v) : ""),
      }
    : false;
  const margin = { top: 16, right: 12, bottom: 0, left: 0 };
  const tooltipSeries = [measure];

  const tooltip = (pie?: boolean) => (
    <Tooltip
      cursor={
        effective === "bar" || effective === "hbar"
          ? { fill: theme.grid, opacity: 0.5 }
          : { stroke: theme.grid }
      }
      content={(props) => (
        <ChartTooltip
          {...props}
          series={tooltipSeries}
          unit={measure.unit}
          pieTotal={pie ? total : undefined}
        />
      )}
    />
  );

  const grid = (
    <CartesianGrid
      stroke={theme.grid}
      vertical={effective === "hbar"}
      horizontal={effective !== "hbar"}
    />
  );
  const valueAxisFormatter = (value: number) => formatNumber(value);
  const nameAxis = (
    <XAxis
      dataKey="name"
      tick={tickStyle}
      tickLine={false}
      axisLine={{ stroke: theme.grid }}
      interval={0}
      height={rows.length > 4 ? 48 : 30}
      angle={rows.length > 4 ? -20 : 0}
      textAnchor={rows.length > 4 ? "end" : "middle"}
    />
  );
  const valueAxis = (
    <YAxis
      tick={tickStyle}
      tickLine={false}
      axisLine={false}
      width={48}
      tickFormatter={valueAxisFormatter}
    />
  );

  let chart: React.ReactElement;

  if (effective === "pie" || effective === "donut") {
    chart = (
      <PieChart>
        {tooltip(true)}
        <Pie
          data={slices}
          dataKey="value"
          nameKey="name"
          innerRadius={effective === "donut" ? "55%" : 0}
          outerRadius="82%"
          paddingAngle={effective === "donut" ? 2 : 0}
          stroke={theme.surface}
          strokeWidth={M.ring}
          cornerRadius={effective === "donut" ? 3 : 0}
          label={
            showLabels
              ? ({ name, percent }: { name?: string; percent?: number }) =>
                  `${name ?? ""} · ${formatNumber((percent ?? 0) * 100)}%`
              : false
          }
          labelLine={false}
        >
          {slices.map((slice, index) => (
            <Cell key={index} fill={sliceColor(index, slice.name)} />
          ))}
        </Pie>
      </PieChart>
    );
  } else if (effective === "radar") {
    chart = (
      <RadarChart data={rows} outerRadius="70%" margin={{ top: 8, right: 32, bottom: 8, left: 32 }}>
        <PolarGrid stroke={theme.grid} />
        <PolarAngleAxis dataKey="name" tick={tickStyle} />
        <PolarRadiusAxis tick={{ fontSize: M.label, fill: theme.axis }} axisLine={false} />
        {tooltip()}
        <Radar
          dataKey="value"
          name={measure.label}
          stroke={color(0)}
          fill={color(0)}
          fillOpacity={M.areaOpacity}
          strokeWidth={M.line}
        />
      </RadarChart>
    );
  } else if (effective === "line") {
    chart = (
      <LineChart data={rows} margin={margin}>
        {grid}
        {nameAxis}
        {valueAxis}
        {tooltip()}
        <Line
          type="monotone"
          dataKey="value"
          name={measure.label}
          stroke={color(0)}
          strokeWidth={M.line}
          dot={{ r: M.dot, fill: color(0), stroke: theme.surface, strokeWidth: M.ring }}
          activeDot={{ r: M.activeDot, stroke: theme.surface, strokeWidth: M.ring }}
          label={labelProp}
        />
      </LineChart>
    );
  } else if (effective === "area") {
    chart = (
      <AreaChart data={rows} margin={margin}>
        {grid}
        {nameAxis}
        {valueAxis}
        {tooltip()}
        <Area
          type="monotone"
          dataKey="value"
          name={measure.label}
          stroke={color(0)}
          fill={color(0)}
          fillOpacity={M.areaOpacity}
          strokeWidth={M.line}
          dot={{ r: M.dot, fill: color(0), stroke: theme.surface, strokeWidth: M.ring }}
          label={labelProp}
        />
      </AreaChart>
    );
  } else if (effective === "hbar") {
    chart = (
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
        {grid}
        <XAxis
          type="number"
          tick={tickStyle}
          tickLine={false}
          axisLine={false}
          tickFormatter={valueAxisFormatter}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={tickStyle}
          tickLine={false}
          axisLine={false}
          width={110}
        />
        {tooltip()}
        <Bar
          dataKey="value"
          name={measure.label}
          radius={[0, M.barRadius, M.barRadius, 0]}
          maxBarSize={28}
          label={
            showLabels
              ? { position: "right", fontSize: M.label, fill: theme.axis, formatter: (v: unknown) => (typeof v === "number" ? formatNumber(v) : "") }
              : false
          }
        >
          {rows.map((_, index) => (
            <Cell key={index} fill={color(index)} />
          ))}
        </Bar>
      </BarChart>
    );
  } else {
    chart = (
      <BarChart data={rows} margin={margin}>
        {grid}
        {nameAxis}
        {valueAxis}
        {tooltip()}
        <Bar
          dataKey="value"
          name={measure.label}
          radius={[M.barRadius, M.barRadius, 0, 0]}
          maxBarSize={48}
          label={labelProp}
        >
          {rows.map((_, index) => (
            <Cell key={index} fill={color(index)} />
          ))}
        </Bar>
      </BarChart>
    );
  }

  const chartHeight =
    effective === "hbar" ? Math.max(height, rows.length * 40 + 40) : height;

  return (
    <ChartPanel
      bare={compact}
      icon={icon}
      title={title}
      subtitle={subtitle}
      actions={
        <ChartTypePicker
          value={effective}
          options={types}
          disabled={disabled}
          onChange={setType}
        />
      }
    >
      <div ref={ref} className="flex flex-col gap-3">
        {headerExtra}
        {rows.length === 0 ? (
          <ChartEmpty height={Math.min(chartHeight, 200)}>Sem dados para mostrar.</ChartEmpty>
        ) : (
          <div style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              {chart}
            </ResponsiveContainer>
          </div>
        )}
        {isPie && slices.length > 1 && (
          // Legenda da pizza: nome, valor e % — a fatia nunca depende só da cor.
          <ul className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2" aria-label={`Legenda de ${title}`}>
            {slices.map((slice, index) => (
              <li key={slice.name} className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: sliceColor(index, slice.name) }} />
                <span className="min-w-0 flex-1 truncate text-base-content/75">{slice.name}</span>
                <span className="shrink-0 font-mono tabular-nums text-base-content/60">
                  {formatNumber(slice.value)} · {total > 0 ? formatNumber((slice.value / total) * 100) : 0}%
                </span>
              </li>
            ))}
          </ul>
        )}
        {effective !== "radar" && !compact && (
          <div className="border-t border-base-300 pt-3" data-export-ignore="true">
            <OptionToggle
              label="Rótulos de valor"
              checked={showLabels}
              onChange={setShowLabels}
            />
          </div>
        )}
      </div>
    </ChartPanel>
  );
}
