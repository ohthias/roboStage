"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ChartLine, FileUp, Link2, Link2Off, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { InlineAlert, Panel, PropertyRow, ToolButton, ToolEmpty, ToolSelect, cn } from "@/components/stage";
import { DEBUG_DECK_CONFIG } from "../lib/config";
import { KIND_LABEL, KIND_ORDER } from "../lib/extract";
import { telemetryFromTable } from "../lib/parsers";
import { SEVERITY_LABEL } from "../lib/severity";
import { alignTelemetry, chartRows, correlate, markers as findMarkers, seriesStats, sliceRange, unitKey } from "../lib/telemetry";
import { CLOCK_LABEL, formatSpan, formatTime } from "../lib/time";
import type { Analysis, ParseResult, Telemetry, TelemetrySeries } from "../types";
import { Mono, SERIES_COLORS, SERIES_DASH, SeverityIcon, fmtInt, fmtNum } from "./ui";

type Source = "main" | "extra";

export default function TelemetryTab({
  main,
  analysis,
  extra,
  busy,
  onAttach,
  onOpenEvent,
}: {
  main: ParseResult;
  analysis: Analysis;
  extra: ParseResult | null;
  busy: boolean;
  onAttach: () => void;
  onOpenEvent: (id: number) => void;
}) {
  const sources = useMemo(() => {
    const list: { key: Source; file: ParseResult }[] = [];
    if (main.telemetry || main.table?.numericColumns.length) list.push({ key: "main", file: main });
    if (extra && (extra.telemetry || extra.table?.numericColumns.length)) list.push({ key: "extra", file: extra });
    return list;
  }, [main, extra]);

  const [sourcePick, setSourcePick] = useState<Source | null>(null);
  const source: Source | null = sourcePick && sources.some((s) => s.key === sourcePick) ? sourcePick : (sources.find((s) => s.key === "extra")?.key ?? sources[0]?.key ?? null);
  const file = source === "extra" ? extra : source === "main" ? main : null;

  const [timePick, setTimePick] = useState<Record<string, number>>({});
  const timeIndex = file?.table ? (timePick[file.fileName] ?? file.table.suggestedTime) : -1;

  const rawTelemetry: Telemetry | null = useMemo(() => {
    if (!file) return null;
    if (file.table) return telemetryFromTable(file.fileName, file.table, timeIndex);
    return file.telemetry;
  }, [file, timeIndex]);

  const sameFile = source === "main";
  const correlation = useMemo(() => (rawTelemetry && main.records.length ? correlate(main.logClock, analysis.timeRange, rawTelemetry, sameFile) : null), [rawTelemetry, main, analysis.timeRange, sameFile]);
  const telemetry = useMemo(() => (rawTelemetry ? alignTelemetry(rawTelemetry, !!correlation?.ok && main.logClock === "month-day") : null), [rawTelemetry, correlation, main.logClock]);

  /* ------------------------------------------- seleção de séries */
  const [picked, setPicked] = useState<string[] | null>(null);
  const series = useMemo(() => telemetry?.series ?? [], [telemetry]);
  const { selectedIds, selected } = useMemo(() => {
    const byId = new Map(series.map((s) => [s.id, s]));
    const first = series.find((s) => s.kind === "battery") ?? series[0];
    const ids = (picked ?? (first ? [first.id] : [])).filter((id) => byId.has(id));
    return { selectedIds: ids, selected: ids.map((id) => byId.get(id)!) };
  }, [series, picked]);
  const baseUnit = selected[0] ? unitKey(selected[0]) : null;

  const toggle = (s: TelemetrySeries) => {
    const cur = selectedIds;
    if (cur.includes(s.id)) setPicked(cur.filter((id) => id !== s.id));
    else if (cur.length < DEBUG_DECK_CONFIG.maxOverlay) setPicked([...cur, s.id]);
  };

  /* ------------------------------------------- zoom */
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  const full = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const s of selected) {
      if (!s.points.length) continue;
      min = Math.min(min, s.points[0].t);
      max = Math.max(max, s.points[s.points.length - 1].t);
    }
    return Number.isFinite(min) ? ([min, max] as [number, number]) : null;
  }, [selected]);
  const view = zoom ?? full;
  const rows = useMemo(() => chartRows(selected, zoom), [selected, zoom]);
  const marks = useMemo(
    () => (correlation?.ok && telemetry && view ? findMarkers(main.records, main.logClock, telemetry.clock, view) : []),
    [correlation, telemetry, view, main.records, main.logClock],
  );

  const zoomBy = (factor: number) => {
    if (!view || !full) return;
    const c = (view[0] + view[1]) / 2;
    const half = ((view[1] - view[0]) * factor) / 2;
    const next: [number, number] = [Math.max(full[0], c - half), Math.min(full[1], c + half)];
    setZoom(next[0] <= full[0] && next[1] >= full[1] ? null : next);
  };
  const pan = (dir: -1 | 1) => {
    if (!zoom || !full) return;
    const w = zoom[1] - zoom[0];
    let a = zoom[0] + dir * w * 0.4;
    a = Math.max(full[0], Math.min(full[1] - w, a));
    setZoom([a, a + w]);
  };

  const activeLabel = (s: unknown): number | null => {
    const v = (s as { activeLabel?: string | number } | null)?.activeLabel;
    const n = v == null ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  };

  /* ------------------------------------------- estados vazios */
  if (!telemetry || !file) {
    return (
      <div className="space-y-3">
        <ToolEmpty
          icon={<ChartLine />}
          title="Nenhuma série numérica identificável"
          description={
            file && !telemetry
              ? "A tabela não tem colunas numéricas com pelo menos dois valores para a coluna de tempo escolhida."
              : "Este arquivo não traz telemetria. Anexe um CSV ou JSON com uma coluna de tempo e uma coluna por variável (ex.: tempo_ms, Bateria (V), loop_ms)."
          }
          action={
            <ToolButton variant="primary" icon={<FileUp />} onClick={onAttach} disabled={busy}>
              Anexar arquivo de telemetria
            </ToolButton>
          }
        />
        <InlineAlert type="info" title="Como obter registros compatíveis">
          Grave no seu OpMode, a cada ciclo, o tempo e as variáveis que quer acompanhar (bateria, potência e velocidade dos motores, encoders, heading da IMU, tempo do loop) em um CSV. Pares
          <Mono> nome=valor </Mono> que se repetem no log (ex.: <Mono>RobotLog.d(&quot;voltage=%.2fV&quot;, v)</Mono>) também viram séries.
        </InlineAlert>
      </div>
    );
  }

  const table = file.table;
  const grouped = KIND_ORDER.map((k) => ({ kind: k, items: series.filter((s) => s.kind === k) })).filter((g) => g.items.length);
  const fmtT = (t: number) => formatTime(t, telemetry.clock, telemetry.timeUnit);

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
      {/* ------------------------------------------- painel de variáveis */}
      <div className="space-y-3">
        <Panel title="Fonte" collapsible>
          {sources.length > 1 && (
            <PropertyRow label="Arquivo">
              <ToolSelect value={source ?? ""} onChange={(e) => (setSourcePick(e.target.value as Source), setPicked(null), setZoom(null))} aria-label="Arquivo da telemetria">
                {sources.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.file.fileName}
                  </option>
                ))}
              </ToolSelect>
            </PropertyRow>
          )}
          {table && (
            <PropertyRow label="Coluna de tempo" hint="Escolha a coluna que representa o tempo">
              <ToolSelect
                value={String(timeIndex)}
                onChange={(e) => (setTimePick({ ...timePick, [file.fileName]: Number(e.target.value) }), setZoom(null))}
                aria-label="Coluna de tempo"
              >
                <option value="-1">Número da amostra</option>
                {table.timeColumns.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.header}
                  </option>
                ))}
              </ToolSelect>
            </PropertyRow>
          )}
          <p className="mt-1 text-[11px] leading-relaxed text-base-content/55">
            {telemetry.origin === "log" ? "Séries extraídas de pares nome=valor do log. " : ""}
            Eixo: {telemetry.timeLabel} · {CLOCK_LABEL[telemetry.clock]}
            {telemetry.timeUnit === "raw" ? " · unidade não informada no arquivo" : ""}.
          </p>
          <ToolButton size="xs" variant="ghost" icon={<FileUp />} className="mt-1" onClick={onAttach} disabled={busy}>
            {extra ? "Trocar arquivo anexado" : "Anexar outro arquivo de telemetria"}
          </ToolButton>
        </Panel>

        <Panel title={`Variáveis (${series.length})`} padded={false}>
          <p className="px-3 pt-2 text-[11px] text-base-content/55">Até {DEBUG_DECK_CONFIG.maxOverlay} séries com a mesma unidade.</p>
          <div className="max-h-[26rem] space-y-2 overflow-y-auto p-2">
            {grouped.map((g) => (
              <fieldset key={g.kind}>
                <legend className="px-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/45">{KIND_LABEL[g.kind]}</legend>
                {g.items.map((s) => {
                  const on = selectedIds.includes(s.id);
                  const idx = selectedIds.indexOf(s.id);
                  const incompatible = !on && baseUnit != null && unitKey(s) !== baseUnit;
                  const full3 = !on && selectedIds.length >= DEBUG_DECK_CONFIG.maxOverlay;
                  const disabled = incompatible || full3;
                  return (
                    <label
                      key={s.id}
                      title={incompatible ? `Unidade diferente (${s.unit ?? "sem unidade"}). Desmarque as séries atuais para comparar.` : full3 ? "Máximo de 3 séries" : undefined}
                      className={cn("flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12px] hover:bg-base-content/[0.04]", disabled && "cursor-not-allowed opacity-45")}
                    >
                      <input type="checkbox" className="checkbox checkbox-xs checkbox-primary" checked={on} disabled={disabled} onChange={() => toggle(s)} />
                      {on && (
                        <svg width="16" height="6" aria-hidden className="shrink-0">
                          <line x1="1" y1="3" x2="15" y2="3" stroke={SERIES_COLORS[idx]} strokeWidth="2" strokeDasharray={SERIES_DASH[idx]} strokeLinecap="round" />
                        </svg>
                      )}
                      <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-base-content/45">{s.unit ?? "—"}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
        </Panel>
      </div>

      {/* ------------------------------------------- gráfico */}
      <div className="min-w-0 space-y-3">
        {correlation && (
          <p className={cn("flex items-start gap-1.5 rounded-md border px-3 py-2 text-[12px]", correlation.ok ? "border-success/30 bg-success/[0.06]" : "border-base-300 bg-base-100 text-base-content/70")}>
            {correlation.ok ? <Link2 size={14} className="mt-0.5 shrink-0 text-success" /> : <Link2Off size={14} className="mt-0.5 shrink-0" />}
            {correlation.reason}
          </p>
        )}

        <Panel
          title={selected.length ? selected.map((s) => s.name).join(" · ") : "Escolha uma variável"}
          icon={<ChartLine />}
          actions={
            <>
              <ToolButton size="xs" variant="ghost" icon={<ZoomIn />} onClick={() => zoomBy(0.5)} disabled={!view} aria-label="Ampliar">
                <span className="hidden sm:inline">Ampliar</span>
              </ToolButton>
              <ToolButton size="xs" variant="ghost" icon={<ZoomOut />} onClick={() => zoomBy(2)} disabled={!zoom} aria-label="Reduzir">
                <span className="hidden sm:inline">Reduzir</span>
              </ToolButton>
              <ToolButton size="xs" variant="ghost" icon={<ArrowLeft />} onClick={() => pan(-1)} disabled={!zoom} aria-label="Voltar no tempo" />
              <ToolButton size="xs" variant="ghost" icon={<ArrowRight />} onClick={() => pan(1)} disabled={!zoom} aria-label="Avançar no tempo" />
              <ToolButton size="xs" variant="ghost" icon={<Maximize2 />} onClick={() => setZoom(null)} disabled={!zoom}>
                Ver tudo
              </ToolButton>
            </>
          }
        >
          {selected.length === 0 ? (
            <ToolEmpty title="Nenhuma série selecionada" description="Marque até três variáveis com a mesma unidade no painel ao lado." />
          ) : (
            <>
              <div className="h-80 w-full select-none" role="img" aria-label={`Gráfico de ${selected.map((s) => s.name).join(", ")} no tempo. Estatísticas na tabela abaixo.`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={rows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                    onMouseDown={(s: unknown) => {
                      const t = activeLabel(s);
                      if (t != null) setDrag({ a: t, b: t });
                    }}
                    onMouseMove={(s: unknown) => {
                      const t = activeLabel(s);
                      if (drag && t != null) setDrag({ ...drag, b: t });
                    }}
                    onMouseUp={() => {
                      if (drag && Math.abs(drag.b - drag.a) > 0) setZoom([Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)]);
                      setDrag(null);
                    }}
                    onMouseLeave={() => setDrag(null)}
                  >
                    <CartesianGrid stroke="var(--color-base-300)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="t"
                      type="number"
                      domain={view ?? ["dataMin", "dataMax"]}
                      allowDataOverflow
                      tickFormatter={fmtT}
                      tick={{ fontSize: 10, fill: "var(--color-base-content)", opacity: 0.6 }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-base-300)" }}
                      minTickGap={48}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "var(--color-base-content)", opacity: 0.6 }}
                      tickLine={false}
                      axisLine={false}
                      width={64}
                      domain={["auto", "auto"]}
                      tickFormatter={(v: number) => `${fmtNum(v, 2)}${selected[0].unit ? ` ${selected[0].unit}` : ""}`}
                    />
                    <Tooltip content={<ChartTooltip series={selected} fmt={fmtT} />} isAnimationActive={false} />
                    {marks.map((m) => (
                      <ReferenceLine
                        key={`m${m.id}`}
                        x={m.t}
                        stroke={m.severity === "warning" ? "var(--color-warning)" : "var(--color-error)"}
                        strokeDasharray={m.severity === "warning" ? "4 3" : undefined}
                        strokeOpacity={0.7}
                        ifOverflow="hidden"
                      />
                    ))}
                    {selected.map((s, i) => (
                      <Line
                        key={s.id}
                        dataKey={s.id}
                        name={s.name}
                        type="linear"
                        stroke={SERIES_COLORS[i]}
                        strokeDasharray={SERIES_DASH[i]}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, stroke: "var(--color-base-100)", strokeWidth: 2 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                    ))}
                    {drag && drag.a !== drag.b && <ReferenceArea x1={Math.min(drag.a, drag.b)} x2={Math.max(drag.a, drag.b)} fill="var(--color-primary)" fillOpacity={0.12} />}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-base-content/60">
                {selected.map((s, i) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5">
                    <svg width="18" height="6" aria-hidden>
                      <line x1="1" y1="3" x2="17" y2="3" stroke={SERIES_COLORS[i]} strokeWidth="2" strokeDasharray={SERIES_DASH[i]} strokeLinecap="round" />
                    </svg>
                    <span className="font-semibold text-base-content/80">{s.name}</span>
                    {s.unit && <span>({s.unit})</span>}
                  </span>
                ))}
                {marks.length > 0 && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <svg width="14" height="10" aria-hidden>
                        <line x1="7" y1="0" x2="7" y2="10" stroke="var(--color-error)" strokeWidth="2" />
                      </svg>
                      erro
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <svg width="14" height="10" aria-hidden>
                        <line x1="7" y1="0" x2="7" y2="10" stroke="var(--color-warning)" strokeWidth="2" strokeDasharray="3 2" />
                      </svg>
                      aviso
                    </span>
                  </>
                )}
                <span className="ml-auto">Arraste sobre o gráfico para ampliar um trecho.</span>
              </div>
            </>
          )}
        </Panel>

        {selected.length > 0 && view && (
          <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
            <table className="w-full text-[12px]">
              <caption className="border-b border-base-300 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                Estatísticas {zoom ? "do trecho ampliado" : "de todo o registro"}
              </caption>
              <thead className="bg-base-200/60 text-[11px] uppercase tracking-wider text-base-content/55">
                <tr>
                  <th scope="col" className="px-3 py-1.5 text-left">Série</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Mínimo</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Máximo</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Média</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Amostras</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Intervalo</th>
                </tr>
              </thead>
              <tbody>
                {selected.map((s, i) => {
                  const st = seriesStats(sliceRange(s.points, zoom));
                  const u = s.unit ? ` ${s.unit}` : "";
                  return (
                    <tr key={s.id} className="border-t border-base-300/70">
                      <th scope="row" className="px-3 py-1.5 text-left font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <svg width="14" height="6" aria-hidden>
                            <line x1="1" y1="3" x2="13" y2="3" stroke={SERIES_COLORS[i]} strokeWidth="2" strokeDasharray={SERIES_DASH[i]} />
                          </svg>
                          {s.name}
                        </span>
                      </th>
                      {st ? (
                        <>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtNum(st.min, 3)}{u}</td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtNum(st.max, 3)}{u}</td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtNum(st.mean, 3)}{u}</td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtInt(st.count)}</td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">{formatSpan(st.tMin, st.tMax, telemetry.timeUnit, telemetry.clock)}</td>
                        </>
                      ) : (
                        <td colSpan={5} className="px-3 py-1.5 text-center text-base-content/50">sem amostras no trecho</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="border-t border-base-300 px-3 py-1.5 text-[11px] text-base-content/45">
              Calculado sobre os dados originais. O gráfico desenha no máximo {fmtInt(DEBUG_DECK_CONFIG.maxChartPoints)} pontos por série, preservando picos e vales.
            </p>
          </div>
        )}

        {marks.length > 0 && (
          <Panel title={`Eventos no trecho (${fmtInt(marks.length)})`} collapsible defaultOpen={marks.length <= 12} padded={false}>
            <ul className="max-h-64 divide-y divide-base-300 overflow-y-auto">
              {marks.slice(0, 80).map((m) => {
                const r = main.records[m.id];
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => onOpenEvent(m.id)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-base-content/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                      <SeverityIcon severity={r.severity} />
                      <span className="sr-only">{SEVERITY_LABEL[r.severity]}</span>
                      <Mono className="w-36 shrink-0 truncate text-base-content/55">{r.timeText}</Mono>
                      <Mono className="min-w-0 flex-1 truncate">{r.message.split("\n", 1)[0]}</Mono>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, series, fmt }: { active?: boolean; payload?: { dataKey?: string | number; value?: number }[]; label?: number | string; series: TelemetrySeries[]; fmt: (t: number) => string }) {
  if (!active || !payload?.length || label == null) return null;
  return (
    <div className="rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[11px] shadow-md">
      <p className="mb-0.5 font-mono font-semibold">{fmt(Number(label))}</p>
      {payload.map((p) => {
        const s = series.find((x) => x.id === p.dataKey);
        if (!s || p.value == null) return null;
        return (
          <p key={s.id} className="flex justify-between gap-3">
            <span>{s.name}</span>
            <span className="font-mono tabular-nums">
              {fmtNum(p.value, 3)}
              {s.unit ? ` ${s.unit}` : ""}
            </span>
          </p>
        );
      })}
    </div>
  );
}
