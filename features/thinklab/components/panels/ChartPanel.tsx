"use client";

import { useEffect, useState } from "react";
import { FlaskConical, Plus, RefreshCw, Unlink, X } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolInput, ToolSwitch } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolCheckbox, ToolSelectBox, ToolSpinner } from "@/components/kit";
import type { ChartItem, ChartKind, ChartSpec } from "../../types";
import { getTestNumbers, listChartTests, type TestOption } from "../../actions/integrations";
import { useDrawTheme } from "../../hooks/useDrawTheme";
import { CHART_KINDS, MAX_ROWS, MAX_SERIES, parseNumber, parseTable } from "../../lib/chart-core";
import { chartFromTest, type TestNumbers } from "../../lib/test-chart";
import { SERIES, toneColors } from "../../lib/tones";

/** Números e aparência do gráfico selecionado. Tudo muda na folha na hora. */
export function ChartPanel({ item, canUseLabTest, onChange }: { item: ChartItem; canUseLabTest: boolean; onChange: (c: ChartSpec) => void }) {
  const c = item.chart;
  const set = (patch: Partial<ChartSpec>) => onChange({ ...c, ...patch });
  return (
    <div className="space-y-4 p-3">
      <div role="group" aria-label="Tipo de gráfico" className="grid grid-cols-4 gap-1">
        {CHART_KINDS.map((k) => (
          <button key={k.id} type="button" title={k.hint} aria-pressed={c.kind === k.id} onClick={() => set({ kind: k.id })} className={cn("flex flex-col items-center gap-1 rounded-md border py-1.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-primary", c.kind === k.id ? "border-primary bg-primary/10 text-primary" : "border-transparent text-base-content/75 hover:bg-base-content/[0.06]")}>
            <KindGlyph kind={k.id} />
            {k.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <Labeled label="Título">
          <ToolInput value={c.title} maxLength={140} onChange={(e) => set({ title: e.target.value })} />
        </Labeled>
        <Labeled label="Unidade">
          <ToolInput value={c.unit ?? ""} maxLength={16} placeholder="pts, cm" onChange={(e) => set({ unit: e.target.value || undefined })} />
        </Labeled>
      </div>

      <section aria-label="Números">
        {c.source ? <Source chart={c} onChange={onChange} /> : canUseLabTest && <PickTest onPick={(data) => onChange(chartFromTest(data, {}, { ...c, title: "" }))} />}
        <Table chart={c} locked={!!c.source} onChange={onChange} />
      </section>

      <div className="space-y-2.5 border-t border-base-300 pt-3">
        <ToolSwitch label="Escrever os valores" checked={!!c.values} onChange={(values) => set({ values: values || undefined })} />
        {c.kind !== "donut" && c.kind !== "radar" && (
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <label htmlFor="thinklab-goal">Linha de meta</label>
            <NumberCell id="thinklab-goal" value={c.goal ?? null} onChange={(goal) => set({ goal: goal ?? undefined })} className="h-8 w-24 rounded-md border border-base-300 bg-base-100 px-2 text-right" placeholder="sem meta" />
          </div>
        )}
      </div>
    </div>
  );
}

const Labeled = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block min-w-0">
    <span className="mb-1 block text-xs text-base-content/70">{label}</span>
    {children}
  </label>
);

/** Aceita vírgula e só avisa quando o número está completo. */
function NumberCell({ value, onChange, ...rest }: { value: number | null; onChange: (v: number | null) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const text = value === null ? "" : String(value).replace(".", ",");
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      inputMode="decimal"
      value={draft ?? text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value);
        if (!e.target.value.trim()) onChange(null);
        else {
          const v = parseNumber(e.target.value);
          if (v !== null) onChange(v);
        }
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function Table({ chart: c, locked, onChange }: { chart: ChartSpec; locked: boolean; onChange: (c: ChartSpec) => void }) {
  const theme = useDrawTheme();
  const single = c.kind === "donut";
  const set = (patch: Partial<ChartSpec>) => onChange({ ...c, ...patch });
  const cell = "h-8 w-full min-w-0 bg-transparent px-2 text-[13px] outline-none focus:bg-primary/[0.06] focus:ring-1 focus:ring-inset focus:ring-primary";

  const paste = (e: React.ClipboardEvent) => {
    const table = parseTable(e.clipboardData.getData("text/plain"));
    if (!table) return;
    e.preventDefault();
    set({ ...table, series: table.series.map((s, i) => ({ ...s, ...(c.series[i]?.tone ? { tone: c.series[i].tone } : {}) })) });
  };

  return (
    <>
      <div className="overflow-auto rounded-md border border-base-300" style={{ maxHeight: "20rem" }} onPaste={locked ? undefined : paste}>
        <table className="w-full border-collapse text-[13px] tabular-nums [&_td]:border-t [&_td]:border-base-300 [&_td+td]:border-l [&_td]:p-0 [&_th+th]:border-l [&_th]:border-base-300 [&_th]:p-0">
          <thead className="sticky top-0 z-10 bg-base-200 text-left">
            <tr>
              <th className="w-28 min-w-24">
                <span className="sr-only">Rótulo</span>
              </th>
              {c.series.map((s, i) => (
                <th key={i} className="min-w-20">
                  <div className="group/col relative flex items-center pl-2">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-[2px]" style={{ background: s.tone ? toneColors(s.tone, theme).solid : SERIES[theme][i % 6], opacity: single && i > 0 ? 0.25 : 1 }} />
                    <input aria-label={`Nome da série ${i + 1}`} value={s.name} readOnly={locked} onChange={(e) => set({ series: c.series.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} className={cn(cell, "pl-1.5 font-semibold")} />
                    {!locked && c.series.length > 1 && <IconButton size="xs" label={`Tirar ${s.name}`} icon={<X />} variant="ghost" className="absolute right-0 bg-base-200! opacity-0 focus-visible:opacity-100 group-hover/col:opacity-100 [@media(hover:none)]:opacity-100" onClick={() => set({ series: c.series.filter((_, k) => k !== i) })} />}
                  </div>
                </th>
              ))}
              {!locked && c.series.length < MAX_SERIES && !single && (
                <th className="w-8">
                  <IconButton size="xs" variant="ghost" label="Nova série" icon={<Plus />} onClick={() => set({ series: [...c.series, { name: `Série ${c.series.length + 1}`, values: c.labels.map(() => null) }] })} />
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {c.labels.map((l, r) => (
              <tr key={r} className="group">
                <td>
                  <input aria-label={`Rótulo ${r + 1}`} value={l} readOnly={locked} onChange={(e) => set({ labels: c.labels.map((x, k) => (k === r ? e.target.value : x)) })} className={cell} />
                </td>
                {c.series.map((s, i) => (
                  <td key={i}>
                    <NumberCell aria-label={`${s.name}, ${l}`} readOnly={locked} value={s.values[r] ?? null} onChange={(v) => set({ series: c.series.map((x, k) => (k === i ? { ...x, values: c.labels.map((_, n) => (n === r ? v : (x.values[n] ?? null))) } : x)) })} className={cn(cell, "text-right")} />
                  </td>
                ))}
                {!locked && !single && c.series.length < MAX_SERIES && <td />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!locked && (
        <div className="mt-2 flex items-center gap-1">
          <ToolButton size="xs" icon={<Plus />} disabled={c.labels.length >= MAX_ROWS} onClick={() => set({ labels: [...c.labels, `Item ${c.labels.length + 1}`], series: c.series.map((s) => ({ ...s, values: [...c.labels.map((_, i) => s.values[i] ?? null), null] })) })}>
            Linha
          </ToolButton>
          <ToolButton size="xs" variant="ghost" disabled={c.labels.length < 2} onClick={() => set({ labels: c.labels.slice(0, -1), series: c.series.map((s) => ({ ...s, values: s.values.slice(0, c.labels.length - 1) })) })}>
            Tirar a última
          </ToolButton>
          <p className="ml-auto text-right text-xs leading-tight text-base-content/70">Cole direto da planilha</p>
        </div>
      )}
    </>
  );
}

function PickTest({ onPick }: { onPick: (data: TestNumbers) => void }) {
  const [tests, setTests] = useState<TestOption[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = async () => {
    setOpen(true);
    const r = await listChartTests();
    if (r.ok) setTests(r.data);
    else setError(r.error);
  };
  const pick = async (id: string) => {
    if (!id) return;
    setBusy(true);
    setError(null);
    const r = await getTestNumbers(id);
    setBusy(false);
    if (!r.ok) setError(r.error);
    else if (!r.data.fields.length) setError("Este teste ainda não tem execuções com números.");
    else onPick(r.data);
  };

  return (
    <div className="mb-2 space-y-2">
      {!open ? (
        <ToolButton icon={<FlaskConical />} onClick={() => void show()} className="w-full">
          Usar um teste do LabTest
        </ToolButton>
      ) : tests === null && !error ? (
        <p className="flex h-8 items-center gap-2 text-[13px] text-base-content/70">
          <ToolSpinner size="xs" /> Buscando seus testes
        </p>
      ) : tests?.length === 0 ? (
        <p className="text-[13px] text-base-content/70">Ainda não há testes neste espaço. Crie um no LabTest e ele aparece aqui.</p>
      ) : (
        tests && (
          <ToolSelectBox aria-label="Teste do LabTest" defaultValue="" disabled={busy} onChange={(e) => void pick(e.target.value)}>
            <option value="" disabled>
              Escolha o teste
            </option>
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </ToolSelectBox>
        )
      )}
      {error && <InlineAlert type="error">{error}</InlineAlert>}
    </div>
  );
}

const when = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/** Gráfico ligado a um teste: escolhe medidas e quantas execuções; os números vêm de lá. */
function Source({ chart, onChange }: { chart: ChartSpec; onChange: (c: ChartSpec) => void }) {
  const source = chart.source!;
  const [data, setData] = useState<TestNumbers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    getTestNumbers(source.id).then((r) => {
      if (!alive) return;
      setBusy(false);
      if (r.ok) setData(r.data);
      else setError(r.error);
    });
    return () => {
      alive = false;
    };
  }, [source.id, tick]);

  const apply = (fields: string[], last = source.last) => data && onChange(chartFromTest(data, { fields, last }, chart));
  const refresh = async () => {
    setBusy(true);
    setError(null);
    const r = await getTestNumbers(source.id);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setData(r.data);
    onChange(chartFromTest(r.data, { fields: source.fields, last: source.last }, chart));
  };

  return (
    <div className="mb-2 space-y-2 rounded-md border border-base-300 p-2.5">
      <div className="flex items-start gap-2">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-base-content/70" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{source.title}</p>
          <p className="text-xs text-base-content/70">Números de {when.format(new Date(source.at))}</p>
        </div>
        <IconButton size="xs" label="Atualizar com o LabTest" icon={busy ? <ToolSpinner size="xs" /> : <RefreshCw />} disabled={busy} onClick={() => void refresh()} />
        <IconButton size="xs" label="Soltar do LabTest e editar à mão" icon={<Unlink />} onClick={() => onChange({ ...chart, source: undefined })} />
      </div>
      {error && (
        <InlineAlert type="error" action={<ToolButton size="xs" onClick={() => (setError(null), setBusy(true), setTick((n) => n + 1))}>Tentar de novo</ToolButton>}>
          {error}
        </InlineAlert>
      )}
      {data && (
        <>
          <div className="max-h-36 space-y-1 overflow-auto" role="group" aria-label="Medidas">
            {data.fields.map((f) => {
              const on = source.fields.includes(f.key);
              return (
                <label key={f.key} className="flex cursor-pointer items-center gap-2 text-[13px]">
                  <ToolCheckbox size="xs" checked={on} disabled={(on && source.fields.length === 1) || (!on && source.fields.length >= MAX_SERIES)} onChange={() => apply(on ? source.fields.filter((k) => k !== f.key) : [...source.fields, f.key])} />
                  <span className="truncate">{f.label}</span>
                  {f.unit && <span className="text-base-content/70">{f.unit}</span>}
                </label>
              );
            })}
          </div>
          <label className="flex items-center justify-between gap-2 text-[13px]">
            Execuções
            <ToolSelectBox className="w-32" value={String(source.last ?? 12)} onChange={(e) => apply(source.fields, Number(e.target.value))}>
              {[6, 12, 24, 60].map((n) => (
                <option key={n} value={n}>
                  Últimas {n}
                </option>
              ))}
            </ToolSelectBox>
          </label>
        </>
      )}
    </div>
  );
}

const GLYPHS: Record<ChartKind, React.ReactNode> = {
  bar: <path d="M4 17V10M9 17V5M14 17V8M19 17V12" strokeWidth={3} />,
  hbar: <path d="M4 5H17M4 10H12M4 15H20" strokeWidth={3} />,
  stacked: <path d="M6 17V12M6 9V6M12 17V9M12 6V3M18 17V14M18 11V8" strokeWidth={3.5} strokeLinecap="butt" />,
  line: <path d="M3 15L9 8L14 12L21 4" />,
  area: <path d="M3 17V13L9 7L14 11L21 5V17Z" fill="currentColor" fillOpacity={0.25} />,
  donut: <path d="M12 3a7.5 7.5 0 1 0 7.5 7.500H12Z M15 2.500a6 6 0 0 1 5 5H15Z" />,
  radar: <path d="M12 2L20.5 8.200L17.3 18H6.700L3.5 8.200Z M12 6L16.5 9.500L14 15L8 13.500L8.5 9Z" />,
};

const KindGlyph = ({ kind }: { kind: ChartKind }) => (
  <svg viewBox="0 0 24 20" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-6">
    {GLYPHS[kind]}
  </svg>
);
