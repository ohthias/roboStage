"use client";

// ---------------------------------------------------------------------------
// Gráficos dos modos CalibraBot (Motores, Giroscópio, PID) e Personalizado.
// O modo Runs usa FllRunsCharts / gráficos de [id]/page.tsx.
//
// Todos os gráficos usam o kit em ./charts: o usuário escolhe o tipo
// (linha, área, barras, empilhado, degraus, dispersão, radar, pizza, rosca…)
// e os tooltips mostram valor + unidade + execução reais.
// ---------------------------------------------------------------------------

import { useMemo, useState } from "react";
import { Gauge, RotateCw, SlidersHorizontal, Timer, TrendingUp } from "lucide-react";

import type { FieldDefinition, TestEntry } from "@/features/labtest/types";
import { getFieldValue } from "@/features/labtest/types";
import type { AccentColor } from "@/features/labtest/lib/modes";
import { computeFieldStats } from "@/features/labtest/lib/stats";
import {
  average,
  buildExecutionRows,
  formatWithUnit,
  toNumber,
  type ChartSeries,
} from "@/features/labtest/lib/chart-data";
import { SeriesChartPanel } from "./charts/SeriesChart";
import { CategoryChartPanel, type CategoryDatum } from "./charts/CategoryChart";
import { ChartSummary, type SeriesChartType } from "./charts/chart-panel";
import { Panel, ToolButton } from "@/components/stage/tool/Tool";

/** Opções vindas dos embeds do Stagebook (partes escondidas e tipo inicial). */
type EmbedDisplayProps = {
  hiddenSections?: string[];
  seriesType?: SeriesChartType;
};
import { EmptyState } from "./shared";

function fieldSeries(fields: FieldDefinition[]): ChartSeries[] {
  return fields.map((field) => ({
    key: field.fieldKey,
    label: field.label,
    unit: field.unit,
  }));
}

function pickField(entry: TestEntry, series: ChartSeries) {
  return toNumber(getFieldValue(entry.values, series.key));
}

const isNumeric = (field: FieldDefinition) =>
  field.type === "number" || field.type === "duration";

function FieldStatBadges({
  fields,
  entries,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent?: AccentColor;
}) {
  // Mesma ordem das séries do gráfico logo acima.
  return (
    <ChartSummary
      items={fields.flatMap((field) => {
        const stats = computeFieldStats(field, entries);
        if (stats.average === undefined) return [];
        return [
          {
            key: field.fieldKey,
            label: field.label,
            parts: [
              { label: "média", value: formatWithUnit(stats.average, field.unit) },
              { label: "mín", value: formatWithUnit(stats.min, field.unit) },
              { label: "máx", value: formatWithUnit(stats.max, field.unit) },
            ],
          },
        ];
      })}
    />
  );
}

// ---------------------------------------------------------------------------
// CalibraBot · Motores
// ---------------------------------------------------------------------------

interface MotorSample {
  rotation: number | null;
  time: number | null;
}

interface MotorCombination {
  key: string;
  label: string;
  samples: MotorSample[];
}

function buildMotorCombinations(entries: TestEntry[]): MotorCombination[] {
  const combinations = new Map<string, MotorCombination>();

  for (const entry of entries) {
    const grouped = new Map<string, MotorSample>();

    for (const value of entry.values) {
      const match = value.fieldKey.match(/^(.*)__(rotacao|tempo)$/);
      if (!match) continue;

      const [, key, variable] = match;
      const sample = grouped.get(key) ?? { rotation: null, time: null };
      grouped.set(key, sample);

      const numeric = toNumber(value.value);
      if (numeric === null) continue;

      if (variable === "rotacao") sample.rotation = numeric;
      else sample.time = numeric;
    }

    for (const [key, sample] of grouped) {
      const combination = combinations.get(key) ?? {
        key,
        label: key.replaceAll("__", " + "),
        samples: [],
      };
      combinations.set(key, combination);
      combination.samples.push(sample);
    }
  }

  return Array.from(combinations.values());
}

/** Rotação média de cada combinação, separada por tempo de execução. */
function rotationByTime(combinations: MotorCombination[]) {
  const groups = new Map<number, Map<string, number[]>>();

  for (const combination of combinations) {
    for (const sample of combination.samples) {
      if (sample.time === null || sample.rotation === null) continue;
      const byCombination = groups.get(sample.time) ?? new Map<string, number[]>();
      groups.set(sample.time, byCombination);
      byCombination.set(combination.key, [
        ...(byCombination.get(combination.key) ?? []),
        sample.rotation,
      ]);
    }
  }

  const labels = new Map(combinations.map((c) => [c.key, c.label]));

  return Array.from(groups.entries())
    .sort(([a], [b]) => a - b)
    .map(([time, byCombination]) => ({
      time,
      data: Array.from(byCombination.entries()).map(
        ([key, numbers]): CategoryDatum => ({
          name: labels.get(key) ?? key,
          value: Math.round((average(numbers) ?? 0) * 100) / 100,
          extras: [
            { label: "Execuções", text: String(numbers.length) },
            { label: "Tempo de execução", text: `${time} s` },
          ],
        }),
      ),
    }));
}

function MotorsCharts({
  fields,
  entries,
  accent,
  hiddenSections,
  seriesType,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent: AccentColor;
} & EmbedDisplayProps) {
  const show = (id: string) => !hiddenSections?.includes(id);
  const rotationFields = fields.filter((f) => f.fieldKey.endsWith("__rotacao"));
  const timeFields = fields.filter((f) => f.fieldKey.endsWith("__tempo"));
  const combinations = useMemo(() => buildMotorCombinations(entries), [entries]);
  const groups = useMemo(() => rotationByTime(combinations), [combinations]);

  const evolutionSeries = useMemo(() => fieldSeries(rotationFields), [rotationFields]);
  const evolutionRows = useMemo(
    () => buildExecutionRows(entries, evolutionSeries, pickField),
    [entries, evolutionSeries],
  );

  const timeData: CategoryDatum[] = combinations.flatMap((combination) => {
    const times = combination.samples
      .map((s) => s.time)
      .filter((v): v is number => v !== null);
    const mean = average(times);
    return mean === null
      ? []
      : [
          {
            name: combination.label,
            value: Math.round(mean * 100) / 100,
            extras: [{ label: "Execuções", text: String(times.length) }],
          },
        ];
  });

  if (rotationFields.length === 0 && timeFields.length === 0) {
    return <EmptyState>Nenhum motor configurado para este teste ainda.</EmptyState>;
  }

  if (entries.length === 0) {
    return (
      <EmptyState>Registre uma execução para ver a comparação das combinações.</EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {rotationFields.length > 0 && show("evolution") && (
        <SeriesChartPanel
          key={seriesType ?? "line"}
          icon={TrendingUp}
          title="Rotação por execução"
          subtitle="Evolução da rotação de cada motor/dupla"
          series={evolutionSeries}
          rows={evolutionRows}
          defaultType={seriesType ?? "line"}
          types={["line", "area", "bar", "stacked", "step", "scatter", "radar"]}
        />
      )}

      {groups.length > 0 && show("rotation") && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {groups.map((group) => (
            <CategoryChartPanel
              key={group.time}
              icon={RotateCw}
              title={`Rotação · ${group.time} s`}
              subtitle="Média por combinação de motores"
              measure={{ key: "value", label: "Rotação", unit: "RPM" }}
              data={group.data}
              defaultType="bar"
            />
          ))}
        </div>
      )}

      {timeFields.length > 0 && timeData.length > 0 && show("time") && (
        <CategoryChartPanel
          icon={Timer}
          title="Tempo médio de execução"
          subtitle="Média por combinação de motores"
          measure={{ key: "value", label: "Tempo", unit: "s" }}
          data={timeData}
          defaultType="bar"
        />
      )}

      {show("badges") && (
        <ChartSummary
          items={combinations.map((combination) => {
            const rotation = average(combination.samples.map((s) => s.rotation).filter((v): v is number => v !== null));
            const time = average(combination.samples.map((s) => s.time).filter((v): v is number => v !== null));
            return {
              key: combination.key,
              label: combination.label,
              parts: [
                ...(rotation !== null ? [{ label: "média", value: formatWithUnit(rotation, "RPM") }] : []),
                ...(time !== null ? [{ label: "tempo", value: formatWithUnit(time, "s") }] : []),
              ],
            };
          })}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CalibraBot · Giroscópio / PID
// ---------------------------------------------------------------------------

function CalibrabotVariablesChart({
  fields,
  entries,
  accent,
  seriesType,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent: AccentColor;
} & EmbedDisplayProps) {
  const comparable = useMemo(() => fields.filter(isNumeric), [fields]);
  const series = useMemo(() => fieldSeries(comparable), [comparable]);
  const rows = useMemo(
    () => buildExecutionRows(entries, series, pickField),
    [entries, series],
  );

  if (comparable.length === 0) {
    return <EmptyState>Nenhuma variável numérica configurada para comparar.</EmptyState>;
  }

  if (entries.length === 0) {
    return <EmptyState>Registre uma execução para ver a comparação das variáveis.</EmptyState>;
  }

  return (
    <SeriesChartPanel
      key={seriesType ?? "line"}
      icon={Gauge}
      title="Comparativo entre variáveis"
      subtitle="Clique nas legendas para ocultar séries"
      series={series}
      rows={rows}
      defaultType={seriesType ?? "line"}
      footer={<FieldStatBadges fields={comparable} entries={entries} accent={accent} />}
    />
  );
}

// ---------------------------------------------------------------------------
// Personalizado — o usuário escolhe os parâmetros e o tipo de gráfico.
// ---------------------------------------------------------------------------

function CustomComparisonChart({
  fields,
  entries,
  accent,
  seriesType,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent: AccentColor;
} & EmbedDisplayProps) {
  const comparable = useMemo(() => fields.filter(isNumeric), [fields]);
  const [selected, setSelected] = useState<string[]>(() =>
    comparable.slice(0, 3).map((f) => f.fieldKey),
  );

  const active = useMemo(
    () => comparable.filter((f) => selected.includes(f.fieldKey)),
    [comparable, selected],
  );
  const series = useMemo(() => fieldSeries(active), [active]);
  const rows = useMemo(
    () => buildExecutionRows(entries, series, pickField),
    [entries, series],
  );

  const toggle = (key: string) =>
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );

  if (comparable.length === 0) {
    return (
      <EmptyState>Este teste não tem parâmetros numéricos para comparar em gráfico.</EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div data-export-ignore="true">
      <Panel title="Escolha o que comparar" icon={<SlidersHorizontal />} className="motion-safe:animate-rise">
        <div className="flex flex-wrap gap-1">
          {comparable.map((field) => (
            <ToolButton
              key={field.fieldKey}
              size="xs"
              active={selected.includes(field.fieldKey)}
              onClick={() => toggle(field.fieldKey)}
            >
              {field.label}
              {field.unit ? <span className="font-normal opacity-60">{field.unit}</span> : null}
            </ToolButton>
          ))}
        </div>
      </Panel>
      </div>

      {entries.length === 0 ? (
        <EmptyState>Registre uma execução para ver a comparação.</EmptyState>
      ) : active.length === 0 ? (
        <EmptyState>Selecione ao menos um parâmetro acima para montar o gráfico.</EmptyState>
      ) : (
        <SeriesChartPanel
          key={seriesType ?? "line"}
          icon={TrendingUp}
          title="Comparativo de parâmetros"
          series={series}
          rows={rows}
          defaultType={seriesType ?? "line"}
          footer={<FieldStatBadges fields={active} entries={entries} accent={accent} />}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function LabTestModeCharts({
  mode,
  config,
  fields,
  entries,
  accent,
  hiddenSections,
  seriesType,
}: {
  mode: string;
  config: unknown;
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent: AccentColor;
} & EmbedDisplayProps) {
  const display = { hiddenSections, seriesType };
  const cfg = (config && typeof config === "object" ? config : {}) as Record<string, unknown>;

  if (mode === "individual" || (mode === "calibrabot" && cfg.tipo === "motores")) {
    return <MotorsCharts fields={fields} entries={entries} accent={accent} {...display} />;
  }

  if (mode === "calibrabot") {
    return <CalibrabotVariablesChart fields={fields} entries={entries} accent={accent} {...display} />;
  }

  if (mode === "custom") {
    return <CustomComparisonChart fields={fields} entries={entries} accent={accent} {...display} />;
  }

  return null;
}
