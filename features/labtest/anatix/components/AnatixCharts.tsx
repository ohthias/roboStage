"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartTheme } from "@/features/labtest/components/charts/chart-theme";
import { fmtNum, seriesWindow } from "@/features/labtest/anatix/lib/analysis";
import type { AnatixStore } from "@/features/labtest/anatix/lib/store";
import { AnatixEmpty, AnatixPanel, legendText } from "./AnatixPanel";
import { Segmented, ToolButton } from "@/components/stage/tool/Tool";
import { CHART_MARKS as M } from "@/features/labtest/components/charts/chart-theme";

const WINDOWS: { label: string; value: number | null }[] = [
  { label: "10 s", value: 10 },
  { label: "30 s", value: 30 },
  { label: "60 s", value: 60 },
  { label: "Tudo", value: null },
];

export function AnatixCharts({
  store,
  version,
  selected,
  onSelectedChange,
}: {
  store: AnatixStore;
  version: number;
  selected: string[];
  onSelectedChange: (metrics: string[]) => void;
}) {
  const { ref, theme } = useChartTheme();
  const [windowSec, setWindowSec] = useState<number | null>(30);

  const names = useMemo(
    () => [...store.metrics.keys()].sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, version],
  );
  const active = selected.filter((n) => store.metrics.has(n));
  const shown = active.length ? active : names.slice(0, 4);

  const shownKey = shown.join("|");
  const lines = useMemo(() => {
    const end = store.lastT;
    return shown.map((name) => ({
      name,
      data: seriesWindow(store.metrics.get(name)!, windowSec, end),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, version, shownKey, windowSec]);

  const loopData = useMemo(() => {
    const end = store.lastT ?? 0;
    const start = windowSec ? end - windowSec * 1000 : -Infinity;
    return store.loop
      .filter((l) => l.t >= start)
      .map((l) => ({ t: l.t / 1000, lps: l.lps, maxUs: l.maxUs, avgUs: l.avgUs }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, version, windowSec]);

  const sections = useMemo(
    () =>
      [...store.sections.values()].map((s) => ({
        name: s.section,
        "média (µs)": s.avgUs,
        "máx (µs)": s.maxUs,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, version],
  );

  const events = useMemo(
    () =>
      [...store.eventCounts]
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 12),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, version],
  );

  const toggle = (name: string) => {
    const base = active.length ? active : shown;
    onSelectedChange(
      base.includes(name) ? base.filter((n) => n !== name) : [...base, name].slice(0, 8),
    );
  };

  const axis = { stroke: theme.axis, fontSize: 11, tickLine: false };
  const tooltip = {
    contentStyle: {
      background: theme.surface,
      border: `1px solid ${theme.grid}`,
      borderRadius: 8, boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
      fontSize: 12,
    },
    labelFormatter: (t: unknown) => `t = ${fmtNum(Number(t))} s`,
    formatter: (v: unknown) => fmtNum(Number(v)),
  };

  return (
    <div ref={ref} className="grid gap-4 xl:grid-cols-2">
      <AnatixPanel
        className="xl:col-span-2"
        title="Métricas no tempo"
        hint="ANX_VALUE — escolha até 8 métricas"
        actions={
          <Segmented
            label="Janela de tempo"
            size="xs"
            value={String(windowSec)}
            onChange={(v) => setWindowSec(WINDOWS.find((w) => String(w.value) === v)?.value ?? windowSec)}
            options={WINDOWS.map((w) => ({ value: String(w.value), label: w.label }))}
          />
        }
      >
        {names.length === 0 ? (
          <AnatixEmpty>Nenhuma métrica recebida ainda. Use ANX_VALUE no sketch.</AnatixEmpty>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {names.map((name) => {
                const idx = shown.indexOf(name);
                const on = idx >= 0;
                return (
                  <ToolButton
                    key={name}
                    size="xs"
                    onClick={() => toggle(name)}
                    aria-pressed={on}
                    className={on ? "border-base-content/25 bg-base-200/70" : "text-base-content/50"}
                  >
                    {on && (
                      <span
                        className="size-2 rounded-full"
                        style={{ background: theme.series[idx % theme.series.length] }}
                      />
                    )}
                    {name}
                  </ToolButton>
                );
              })}
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart margin={{ top: 4, right: 12, bottom: 0, left: -8 }}>
                  <CartesianGrid stroke={theme.grid} vertical={false} />
                  <XAxis
                    dataKey="t"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(t) => `${fmtNum(t, 1)}s`}
                    allowDuplicatedCategory={false}
                    {...axis}
                  />
                  <YAxis tickFormatter={(v) => fmtNum(v)} width={56} {...axis} />
                  <Tooltip {...tooltip} />
                  {lines.map((line, i) => (
                    <Line
                      key={line.name}
                      data={line.data}
                      dataKey="v"
                      name={line.name}
                      type="linear"
                      dot={false}
                      strokeWidth={M.line}
                      stroke={theme.series[i % theme.series.length]}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </AnatixPanel>

      <AnatixPanel title="Desempenho do loop" hint="Loops por segundo e tempo do loop (relatório automático) — um eixo por gráfico">
        {loopData.length === 0 ? (
          <AnatixEmpty>Aguardando relatórios automáticos (frame L).</AnatixEmpty>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Loops por segundo</p>
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={loopData} margin={{ top: 4, right: 0, bottom: 0, left: -8 }} syncId="anatix-loop">
                    <CartesianGrid stroke={theme.grid} vertical={false} />
                    <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(t) => `${fmtNum(t, 1)}s`} hide />
                    <YAxis tickFormatter={(v) => fmtNum(v)} width={48} {...axis} />
                    <Tooltip {...tooltip} />
                    <Line dataKey="lps" name="loops/s" dot={false} strokeWidth={M.line} stroke={theme.series[0]} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Tempo do loop (µs)</p>
                <span className="flex items-center gap-3 text-[11px] text-base-content/65">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 rounded" style={{ background: theme.series[1] }} /> pior
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 rounded border-t-2 border-dashed" style={{ borderColor: theme.series[3] }} /> médio
                  </span>
                </span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={loopData} margin={{ top: 4, right: 0, bottom: 0, left: -8 }} syncId="anatix-loop">
                    <CartesianGrid stroke={theme.grid} vertical={false} />
                    <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(t) => `${fmtNum(t, 1)}s`} {...axis} />
                    <YAxis tickFormatter={(v) => fmtNum(v)} width={48} {...axis} />
                    <Tooltip {...tooltip} />
                    <Line dataKey="maxUs" name="pior loop (µs)" dot={false} strokeWidth={M.line} stroke={theme.series[1]} isAnimationActive={false} />
                    <Line dataKey="avgUs" name="loop médio (µs)" dot={false} strokeWidth={M.line} strokeDasharray="4 3" stroke={theme.series[3]} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </AnatixPanel>

      <AnatixPanel title="Tempo das seções" hint="ANX_SCOPE / ANX_SECTION — média e máximo do último período">
        {sections.length === 0 ? (
          <AnatixEmpty>Nenhuma seção cronometrada ainda.</AnatixEmpty>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sections} margin={{ top: 4, right: 0, bottom: 0, left: -8 }} barGap={2}>
                <CartesianGrid stroke={theme.grid} vertical={false} />
                <XAxis dataKey="name" {...axis} />
                <YAxis tickFormatter={(v) => fmtNum(v)} width={52} {...axis} />
                <Tooltip {...tooltip} labelFormatter={(l) => String(l)} />
                <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" iconSize={8} formatter={legendText} />
                <Bar dataKey="média (µs)" fill={theme.series[1]} radius={[M.barRadius, M.barRadius, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="máx (µs)" fill={theme.series[0]} radius={[M.barRadius, M.barRadius, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </AnatixPanel>

      <AnatixPanel className="xl:col-span-2" title="Eventos" hint="ANX_EVENT — quantas vezes cada evento aconteceu">
        {events.length === 0 ? (
          <AnatixEmpty>Nenhum evento recebido ainda.</AnatixEmpty>
        ) : (
          <div style={{ height: Math.max(120, events.length * 30 + 30) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={events} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid stroke={theme.grid} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axis} />
                <YAxis type="category" dataKey="name" width={120} {...axis} />
                <Tooltip {...tooltip} labelFormatter={(l) => String(l)} />
                <Bar dataKey="total" name="ocorrências" fill={theme.series[0]} radius={[0, M.barRadius, M.barRadius, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </AnatixPanel>
    </div>
  );
}
