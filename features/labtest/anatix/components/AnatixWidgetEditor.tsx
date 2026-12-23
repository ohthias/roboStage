"use client";

// ---------------------------------------------------------------------------
// Editor de um bloco do painel: tipo, métricas, janela, tamanho e opções,
// com pré-visualização ao vivo dos dados que estão chegando.
// ---------------------------------------------------------------------------

import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  ChartArea,
  ChartColumn,
  ChartLine,
  ChartNoAxesColumn,
  ChartPie,
  ChartScatter,
  Gauge,
  Grid3x3,
  ListTree,
  Plus,
  Radar,
  Rows3,
  Sigma,
  TableProperties,
  Timer,
  X,
} from "lucide-react";
import type { AnatixStatKey, AnatixWidget, AnatixWidgetOptions, AnatixWidgetType } from "@/features/labtest/anatix/types";
import {
  BUCKET_OPTIONS,
  STAT_LABEL,
  TRANSFORM_LABEL,
  WIDGET_SIZES,
  WIDGET_SPEC,
  WIDGET_SPECS,
  WIDGET_WINDOWS,
  createWidget,
} from "@/features/labtest/anatix/lib/dashboard";
import { AnatixWidgetView, type WidgetContext } from "./AnatixWidgetView";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolSwitch } from "@/components/stage/tool/Tool";
import { kit } from "@/components/stage/tool/kit-classes";

export const WIDGET_ICON: Record<AnatixWidgetType, typeof ChartLine> = {
  line: ChartLine,
  area: ChartArea,
  bars: ChartColumn,
  scatter: ChartScatter,
  histogram: ChartNoAxesColumn,
  gauge: Gauge,
  kpi: Activity,
  radar: Radar,
  "state-pie": ChartPie,
  "event-rate": Timer,
  "table-stats": Sigma,
  "table-samples": Rows3,
  "table-correlation": Grid3x3,
  "table-transitions": ListTree,
  "table-events": TableProperties,
};

export function AnatixWidgetEditor({
  dialogRef,
  initial,
  ctx,
  onSave,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  /** null = criar um bloco novo (começa escolhendo o tipo). Remonte com `key` para trocar. */
  initial: AnatixWidget | null;
  ctx: WidgetContext;
  onSave: (widget: AnatixWidget) => void;
}) {
  const [draft, setDraft] = useState<AnatixWidget | null>(initial);
  const [customMetric, setCustomMetric] = useState("");

  const names = [...ctx.store.metrics.keys()].sort();
  const machines = [...new Set(ctx.store.transitions.map((t) => t.machine))].sort();

  function close() {
    dialogRef.current?.close();
  }

  function chooseType(type: AnatixWidgetType) {
    const spec = WIDGET_SPEC[type];
    // Mantém as métricas já escolhidas ao trocar de tipo.
    const keep = draft?.metrics ?? [];
    const base = createWidget(type, keep.length ? keep : names.slice(0, Math.min(spec.metrics.max, Math.max(spec.metrics.min, spec.group === "table" ? 0 : 2))));
    setDraft(draft ? { ...base, id: draft.id, size: draft.size, title: draft.title === WIDGET_SPEC[draft.type].label ? base.title : draft.title } : base);
  }

  function patch(p: Partial<AnatixWidget>) {
    setDraft((d) => (d ? { ...d, ...p } : d));
  }
  function patchOptions(p: AnatixWidgetOptions) {
    setDraft((d) => (d ? { ...d, options: { ...d.options, ...p } } : d));
  }

  const spec = draft ? WIDGET_SPEC[draft.type] : null;

  function toggleMetric(name: string) {
    if (!draft || !spec) return;
    const has = draft.metrics.includes(name);
    if (has) return patch({ metrics: draft.metrics.filter((m) => m !== name) });
    if (spec.metrics.max === 1) return patch({ metrics: [name] });
    if (draft.metrics.length >= spec.metrics.max) return;
    patch({ metrics: [...draft.metrics, name] });
  }

  function addCustomMetric() {
    const name = customMetric.trim();
    if (!name || !draft || !spec) return;
    setCustomMetric("");
    if (draft.metrics.includes(name)) return;
    patch({ metrics: spec.metrics.max === 1 ? [name] : [...draft.metrics, name].slice(0, spec.metrics.max) });
  }

  const allNames = [...new Set([...names, ...(draft?.metrics ?? [])])];
  const metricsOk = !spec || spec.metrics.max === 0 || draft!.metrics.length === 0 || draft!.metrics.length >= spec.metrics.min;

  return (
    <dialog ref={dialogRef} className="modal">
      <div className="modal-box flex max-h-[92vh] w-11/12 max-w-5xl flex-col overflow-hidden rounded-lg border border-base-300 p-0 shadow-xl">
        <header className="flex items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
          <div className="flex items-center gap-2">
            {draft && !initial && (
              <IconButton label="Voltar aos tipos" icon={<ArrowLeft />} size="xs" onClick={() => setDraft(null)} />
            )}
            <h3 className="text-sm font-bold">
              {!draft ? "Adicionar bloco" : initial ? "Editar bloco" : `Novo bloco · ${spec!.label}`}
            </h3>
          </div>
          <IconButton label="Fechar" icon={<X />} size="xs" onClick={close} />
        </header>

        {!draft ? (
          <div className="overflow-y-auto p-4">
            {(["chart", "table"] as const).map((group) => (
              <section key={group} className="mb-5 last:mb-0">
                <h4 className={kit.section}>
                  {group === "chart" ? "Gráficos" : "Tabelas"}
                </h4>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {WIDGET_SPECS.filter((s) => s.group === group).map((s) => {
                    const Icon = WIDGET_ICON[s.type];
                    return (
                      <button
                        key={s.type}
                        type="button"
                        onClick={() => chooseType(s.type)}
                        className="flex items-start gap-3 rounded-md border border-base-300 bg-base-100 p-2.5 text-left transition-colors duration-[var(--duration-fast)] hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Icon size={17} />
                        </span>
                        <span className="flex flex-col gap-0.5">
                          <span className="text-[13px] font-semibold">{s.label}</span>
                          <span className="text-[11px] leading-snug text-base-content/55">{s.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            {/* Formulário */}
            <div className="flex flex-col gap-4 border-base-300 p-4 lg:border-r">
              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-base-content/60">Título</span>
                <input
                  className={`${kit.field} h-8 w-full`}
                  value={draft.title}
                  maxLength={80}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-base-content/60">Tipo</span>
                <select
                  className={`${kit.field} h-8 w-full`}
                  value={draft.type}
                  onChange={(e) => chooseType(e.target.value as AnatixWidgetType)}
                >
                  <optgroup label="Gráficos">
                    {WIDGET_SPECS.filter((s) => s.group === "chart").map((s) => (
                      <option key={s.type} value={s.type}>{s.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Tabelas">
                    {WIDGET_SPECS.filter((s) => s.group === "table").map((s) => (
                      <option key={s.type} value={s.type}>{s.label}</option>
                    ))}
                  </optgroup>
                </select>
              </label>

              {spec!.metrics.max > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="flex items-baseline justify-between text-[11px] font-semibold text-base-content/60">
                    {spec!.metrics.labels ? "Eixos" : "Métricas"}
                    <span className="font-normal text-base-content/45">
                      {spec!.metrics.min === spec!.metrics.max
                        ? `${spec!.metrics.min}`
                        : `${spec!.metrics.min || 0}–${spec!.metrics.max}`}{" "}
                      · vazio = automático
                    </span>
                  </span>
                  {spec!.metrics.labels ? (
                    spec!.metrics.labels.map((label, i) => (
                      <select aria-label={label}
                        key={label}
                        className={`${kit.field} h-8 w-full`}
                        value={draft.metrics[i] ?? ""}
                        onChange={(e) => {
                          const next = [...draft.metrics];
                          next[i] = e.target.value;
                          patch({ metrics: next.filter(Boolean) });
                        }}
                      >
                        <option value="">{label}: automático</option>
                        {allNames.map((n) => (
                          <option key={n} value={n}>{label}: {n}</option>
                        ))}
                      </select>
                    ))
                  ) : allNames.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {allNames.map((n) => {
                        const idx = draft.metrics.indexOf(n);
                        const on = idx >= 0;
                        const missing = !ctx.store.metrics.has(n);
                        return (
                          <ToolButton
                            key={n}
                            size="xs"
                            aria-pressed={on}
                            onClick={() => toggleMetric(n)}
                            disabled={!on && spec!.metrics.max > 1 && draft.metrics.length >= spec!.metrics.max}
                            className={`${on ? "border-base-content/25 bg-base-200/70" : "text-base-content/50"} ${missing ? "italic" : ""}`}
                            title={missing ? "Ainda não recebida nesta sessão" : undefined}
                          >
                            {on && (
                              <span className="size-2 rounded-full" style={{ background: ctx.theme.series[idx % ctx.theme.series.length] }} />
                            )}
                            {n}
                          </ToolButton>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-base-content/50">Nenhuma métrica recebida ainda — digite o nome abaixo.</p>
                  )}
                  <div className="flex w-full gap-1">
                    <input aria-label="Outra métrica pelo nome (ex.: erro)"
                      className={`${kit.field} h-7 w-full text-xs`}
                      placeholder="Outra métrica pelo nome (ex.: erro)"
                      value={customMetric}
                      maxLength={80}
                      onChange={(e) => setCustomMetric(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomMetric();
                        }
                      }}
                    />
                    <IconButton label="Adicionar métrica" icon={<Plus />} size="xs" variant="outline" onClick={addCustomMetric} />
                  </div>
                  {!metricsOk && (
                    <InlineAlert type="warning">Escolha pelo menos {spec!.metrics.min} métricas.</InlineAlert>
                  )}
                </div>
              )}

              {spec!.windowed && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-base-content/60">Janela de tempo</span>
                  <Segmented
                    label="Janela de tempo"
                    size="xs"
                    value={draft.windowSec === null ? "all" : String(draft.windowSec)}
                    onChange={(v) => patch({ windowSec: v === "all" ? null : Number(v) })}
                    options={WIDGET_WINDOWS.map((w) => ({ value: w.value === null ? "all" : String(w.value), label: w.label }))}
                    className="max-w-full flex-wrap"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-base-content/60">Largura</span>
                <Segmented
                  label="Largura"
                  size="xs"
                  value={draft.size}
                  onChange={(size) => patch({ size })}
                  options={WIDGET_SIZES.map((sz) => ({ value: sz.key, label: sz.label }))}
                  className="w-full [&>button]:flex-1"
                />
              </div>

              <WidgetOptionsForm key={`${draft.id}-${draft.type}`} draft={draft} machines={machines} onChange={patchOptions} />
            </div>

            {/* Pré-visualização */}
            <div className="flex min-w-0 flex-col gap-2 bg-base-200/40 p-4">
              <span className={kit.section}>Pré-visualização com os dados atuais</span>
              <div className="rounded-lg border border-base-300 bg-base-100 p-3 motion-safe:animate-rise sm:p-4">
                <h4 className="mb-3 text-[13px] font-bold">{draft.title || spec!.label}</h4>
                <AnatixWidgetView widget={draft} ctx={ctx} height={240} />
              </div>
            </div>
          </div>
        )}

        {draft && (
          <footer className="flex justify-end gap-2 border-t border-base-300 bg-base-200/40 px-4 py-2.5">
            <ToolButton variant="ghost" onClick={close}>
              Cancelar
            </ToolButton>
            <ToolButton
              variant="primary"
              disabled={!metricsOk}
              onClick={() => {
                onSave({ ...draft, title: draft.title.trim() || spec!.label });
                close();
              }}
            >
              {initial ? "Salvar bloco" : "Adicionar ao painel"}
            </ToolButton>
          </footer>
        )}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button aria-label="Fechar">fechar</button>
      </form>
    </dialog>
  );
}

function numOrNull(value: string) {
  if (value.trim() === "") return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function WidgetOptionsForm({
  draft,
  machines,
  onChange,
}: {
  draft: AnatixWidget;
  machines: string[];
  onChange: (p: AnatixWidgetOptions) => void;
}) {
  const spec = WIDGET_SPEC[draft.type];
  const o = draft.options;
  if (!spec.options.length) return null;
  const has = (k: (typeof spec.options)[number]) => spec.options.includes(k);

  return (
    <fieldset className="flex flex-col gap-3 rounded-md border border-base-300 p-3">
      <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Opções</legend>

      {has("transform") && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-base-content/60">Mostrar</span>
          <select aria-label="Mostrar"
            className={`${kit.field} h-7 w-full text-xs`}
            value={o.transform ?? "raw"}
            onChange={(e) => onChange({ transform: e.target.value as AnatixWidgetOptions["transform"] })}
          >
            {Object.entries(TRANSFORM_LABEL).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
          {o.transform === "smooth" && (
            <label className="flex items-center gap-2 text-xs text-base-content/60">
              Suavizar
              <input
                type="range"
                min={2}
                max={50}
                value={o.smoothN ?? 5}
                className="range range-primary range-xs flex-1"
                onChange={(e) => onChange({ smoothN: Number(e.target.value) })}
              />
              <span className="w-16 text-right font-mono">{o.smoothN ?? 5} amostras</span>
            </label>
          )}
        </div>
      )}

      {has("stats") && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-base-content/60">Estatísticas</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(STAT_LABEL) as AnatixStatKey[]).map((k) => {
              const current = o.stats ?? ["avg", "max"];
              const on = current.includes(k);
              return (
                <ToolButton
                  key={k}
                  size="xs"
                  active={on}
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? current.filter((s) => s !== k) : [...current, k];
                    if (next.length) onChange({ stats: next });
                  }}
                >
                  {STAT_LABEL[k]}
                </ToolButton>
              );
            })}
          </div>
        </div>
      )}

      {(has("step") || has("stacked") || has("horizontal")) && (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {has("step") && (
            <ToolSwitch label="Degraus" checked={!!o.step} onChange={(step) => onChange({ step })} className="flex-row-reverse justify-end gap-2 py-0 text-xs" />
          )}
          {has("stacked") && (
            <ToolSwitch label="Empilhar" checked={!!o.stacked} onChange={(stacked) => onChange({ stacked })} className="flex-row-reverse justify-end gap-2 py-0 text-xs" />
          )}
          {has("horizontal") && (
            <ToolSwitch label="Barras deitadas" checked={!!o.horizontal} onChange={(horizontal) => onChange({ horizontal })} className="flex-row-reverse justify-end gap-2 py-0 text-xs" />
          )}
        </div>
      )}

      {has("bins") && (
        <label className="flex items-center gap-2 text-xs text-base-content/60">
          {draft.type === "event-rate" ? "Blocos de tempo" : "Faixas"}
          <input
            type="range"
            min={4}
            max={80}
            value={o.bins ?? 20}
            className="range range-primary range-xs flex-1"
            onChange={(e) => onChange({ bins: Number(e.target.value) })}
          />
          <span className="w-8 text-right font-mono">{o.bins ?? 20}</span>
        </label>
      )}

      {has("bucketMs") && (
        <label className="flex flex-col gap-1.5 text-xs text-base-content/60">
          Agrupar amostras a cada
          <select
            className={`${kit.field} h-7 w-full text-xs`}
            value={o.bucketMs ?? 250}
            onChange={(e) => onChange({ bucketMs: Number(e.target.value) })}
          >
            {BUCKET_OPTIONS.map((ms) => (
              <option key={ms} value={ms}>{ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`}</option>
            ))}
          </select>
        </label>
      )}

      {has("limits") && (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-base-content/60">
            Mínimo
            <input className={`${kit.field} h-7 text-xs`} inputMode="decimal" placeholder="observado" defaultValue={o.min ?? ""} onChange={(e) => onChange({ min: numOrNull(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-base-content/60">
            Máximo
            <input className={`${kit.field} h-7 text-xs`} inputMode="decimal" placeholder="observado" defaultValue={o.max ?? ""} onChange={(e) => onChange({ max: numOrNull(e.target.value) })} />
          </label>
        </div>
      )}

      {(has("target") || has("unit")) && (
        <div className="grid grid-cols-2 gap-2">
          {has("target") && (
            <label className="flex flex-col gap-1 text-xs text-base-content/60">
              Meta / referência
              <input className={`${kit.field} h-7 text-xs`} inputMode="decimal" placeholder="nenhuma" defaultValue={o.target ?? ""} onChange={(e) => onChange({ target: numOrNull(e.target.value) })} />
            </label>
          )}
          {has("unit") && (
            <label className="flex flex-col gap-1 text-xs text-base-content/60">
              Unidade
              <input className={`${kit.field} h-7 text-xs`} placeholder="ex.: cm" maxLength={12} defaultValue={o.unit ?? ""} onChange={(e) => onChange({ unit: e.target.value.trim() || undefined })} />
            </label>
          )}
        </div>
      )}

      {has("machine") && (
        <label className="flex flex-col gap-1.5 text-xs text-base-content/60">
          Máquina de estados
          <select
            className={`${kit.field} h-7 w-full text-xs`}
            value={o.machine ?? ""}
            onChange={(e) => onChange({ machine: e.target.value || null })}
          >
            <option value="">{draft.type === "table-transitions" ? "Todas" : "Automática (primeira)"}</option>
            {[...new Set([...machines, ...(o.machine ? [o.machine] : [])])].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
    </fieldset>
  );
}
