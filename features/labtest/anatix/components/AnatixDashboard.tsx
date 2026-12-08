"use client";

// ---------------------------------------------------------------------------
// Painel personalizado do laboratório Anatix: o usuário monta os blocos
// (gráficos e tabelas), escolhe métricas, janela e tamanho, reordena
// arrastando e aplica modelos prontos. A lista fica salva no laboratório.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  EllipsisVertical,
  GripVertical,
  LayoutDashboard,
  LayoutGrid,
  Pencil,
  Plus,
  Sparkles,
  Timer,
  Trash2,
  Upload,
} from "lucide-react";
import { useChartTheme } from "@/features/labtest/components/charts/chart-theme";
import {
  IconButton,
  InlineAlert,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolEmpty,
  ToolMenu,
  ToolSelect,
  useToolConfirm,
} from "@/components/stage/tool/Tool";
import { riseDelay } from "@/features/labtest/components/shared";
import { ANATIX_MAX_WIDGETS, type AnatixWidget, type AnatixWidgetSize } from "@/features/labtest/anatix/types";
import {
  DASHBOARD_PRESETS,
  WIDGET_SIZES,
  WIDGET_SPEC,
  WIDGET_WINDOWS,
  newWidgetId,
  normalizeDashboard,
} from "@/features/labtest/anatix/lib/dashboard";
import type { AnatixStore } from "@/features/labtest/anatix/lib/store";
import { AnatixWidgetView, type WidgetContext } from "./AnatixWidgetView";
import { AnatixWidgetEditor, WIDGET_ICON } from "./AnatixWidgetEditor";

const SPAN: Record<AnatixWidgetSize, string> = {
  sm: "",
  md: "md:col-span-2",
  lg: "md:col-span-2 xl:col-span-3",
  full: "md:col-span-2 xl:col-span-4",
};

function windowLabel(sec: number | null) {
  return WIDGET_WINDOWS.find((w) => w.value === sec)?.label ?? (sec ? `${sec} s` : "Tudo");
}

export function AnatixDashboard({
  store,
  version,
  widgets,
  onChange,
  fileName,
}: {
  store: AnatixStore;
  version: number;
  widgets: AnatixWidget[];
  onChange: (widgets: AnatixWidget[]) => void;
  fileName: string;
}) {
  const { ref, theme } = useChartTheme();
  const ctx: WidgetContext = { store, version, theme, fileName };
  const editorRef = useRef<HTMLDialogElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ key: number; widget: AnatixWidget | null } | null>(null);
  const [arranging, setArranging] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const full = widgets.length >= ANATIX_MAX_WIDGETS;
  const names = [...store.metrics.keys()].sort();

  // Abre o editor depois que ele monta (é remontado a cada abertura via `key`).
  useEffect(() => {
    if (editing) editorRef.current?.showModal();
  }, [editing]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(id);
  }, [notice]);

  function openEditor(widget: AnatixWidget | null) {
    if (!widget && full) return setNotice(`O painel aceita até ${ANATIX_MAX_WIDGETS} blocos.`);
    setEditing({ key: Date.now(), widget });
  }

  function save(widget: AnatixWidget) {
    const exists = widgets.some((w) => w.id === widget.id);
    onChange(exists ? widgets.map((w) => (w.id === widget.id ? widget : w)) : [...widgets, widget]);
  }

  function update(id: string, patch: Partial<AnatixWidget>) {
    onChange(widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }

  function remove(id: string) {
    onChange(widgets.filter((w) => w.id !== id));
  }

  function duplicate(id: string) {
    if (full) return setNotice(`O painel aceita até ${ANATIX_MAX_WIDGETS} blocos.`);
    const i = widgets.findIndex((w) => w.id === id);
    const copy = { ...widgets[i], id: newWidgetId(), title: `${widgets[i].title} (cópia)` };
    onChange([...widgets.slice(0, i + 1), copy, ...widgets.slice(i + 1)]);
  }

  function move(id: string, delta: number) {
    const i = widgets.findIndex((w) => w.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= widgets.length) return;
    const next = [...widgets];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = widgets.findIndex((w) => w.id === dragId);
    const to = widgets.findIndex((w) => w.id === targetId);
    const next = [...widgets];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  function applyPreset(key: string, mode: "replace" | "append") {
    const preset = DASHBOARD_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    const built = preset.build(names);
    if (mode === "replace" && widgets.length && !confirm("Trocar os blocos atuais pelo modelo?")) return;
    const next = (mode === "replace" ? built : [...widgets, ...built]).slice(0, ANATIX_MAX_WIDGETS);
    onChange(next);
    if (!names.length) setNotice("Modelo aplicado. Os blocos se preenchem assim que as métricas chegarem.");
  }

  function setAllWindows(sec: number | null) {
    onChange(widgets.map((w) => (WIDGET_SPEC[w.type].windowed ? { ...w, windowSec: sec } : w)));
  }

  function exportLayout() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ anatixDashboard: 1, widgets }, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}-painel.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importLayout(file: File) {
    try {
      const data = JSON.parse(await file.text());
      const imported = normalizeDashboard(Array.isArray(data) ? data : data?.widgets).map((w) => ({ ...w, id: newWidgetId() }));
      if (!imported.length) return setNotice("O arquivo não tem blocos de painel válidos.");
      if (widgets.length && !confirm(`Trocar os ${widgets.length} blocos atuais pelos ${imported.length} do arquivo?`)) return;
      onChange(imported);
      setNotice(`${imported.length} blocos importados.`);
    } catch {
      setNotice("Não foi possível ler o arquivo de layout.");
    }
  }

  const { confirm: askConfirm, dialog: confirmDialog } = useToolConfirm();

  return (
    <div ref={ref} className="flex flex-col gap-4">
      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2">
        <div className="flex items-center gap-2 text-[13px]">
          <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
            <LayoutDashboard size={15} />
          </span>
          <span className="font-bold">Meu painel</span>
          <ToolBadge tone={full ? "warning" : "ink"} className="font-mono">
            {widgets.length}/{ANATIX_MAX_WIDGETS}
          </ToolBadge>
          <span className="hidden text-[11px] text-base-content/50 sm:inline">salvo automaticamente</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolButton variant="primary" icon={<Plus />} onClick={() => openEditor(null)} disabled={full}>
            Adicionar bloco
          </ToolButton>

          <div className="dropdown dropdown-end">
            <ToolButton tabIndex={0} icon={<Sparkles />}>
              Modelos
            </ToolButton>
            <ul tabIndex={0} className="dropdown-content z-30 mt-1 w-80 rounded-lg border border-base-300 bg-base-100 p-1 shadow-xl">
              {DASHBOARD_PRESETS.map((p) => (
                <li key={p.key} className="flex flex-col items-start gap-1 rounded-md px-2.5 py-2 hover:bg-base-content/[0.04]">
                  <span className="text-[13px] font-semibold">{p.label}</span>
                  <span className="text-[11px] leading-snug text-base-content/55">{p.description}</span>
                  <span className="mt-1 flex gap-1">
                    <ToolButton size="xs" variant="primary" onClick={() => applyPreset(p.key, "replace")}>
                      Usar
                    </ToolButton>
                    <ToolButton size="xs" onClick={() => applyPreset(p.key, "append")} disabled={full}>
                      Somar ao painel
                    </ToolButton>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {widgets.length > 0 && (
            <>
              <ToolSelect
                className="w-auto"
                value=""
                aria-label="Janela de tempo de todos os blocos"
                onChange={(e) => {
                  if (e.target.value) setAllWindows(e.target.value === "all" ? null : Number(e.target.value));
                }}
              >
                <option value="" disabled>Janela de todos…</option>
                {WIDGET_WINDOWS.map((w) => (
                  <option key={w.label} value={w.value ?? "all"}>{w.label}</option>
                ))}
              </ToolSelect>
              <ToolButton active={arranging} icon={arranging ? <Check /> : <LayoutGrid />} onClick={() => setArranging((a) => !a)}>
                {arranging ? "Concluir" : "Organizar"}
              </ToolButton>
            </>
          )}

          <ToolMenu
            label={<span className="sr-only">Mais opções do painel</span>}
            icon={<EllipsisVertical />}
            align="end"
            className="[&>button]:px-2 [&>button>svg:last-child]:hidden"
            items={[
              { label: "Exportar layout (.json)", icon: <Download />, onSelect: exportLayout, disabled: !widgets.length },
              { label: "Importar layout", icon: <Upload />, onSelect: () => importRef.current?.click() },
              ...(widgets.length > 0
                ? [
                    "divider" as const,
                    {
                      label: "Limpar painel",
                      icon: <Trash2 />,
                      danger: true,
                      onSelect: async () => {
                        const ok = await askConfirm({
                          title: "Limpar o painel?",
                          message: `Os ${widgets.length} blocos saem do painel. Exporte o layout antes, se quiser guardar.`,
                          confirmLabel: "Limpar",
                          intent: "danger",
                        });
                        if (ok) onChange([]);
                      },
                    },
                  ]
                : []),
            ]}
          />
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importLayout(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {notice && (
        <InlineAlert type="info" className="motion-safe:animate-rise">
          {notice}
        </InlineAlert>
      )}

      {widgets.length === 0 ? (
        <EmptyDashboard onAdd={() => openEditor(null)} onPreset={(key) => applyPreset(key, "replace")} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {widgets.map((w, i) => {
            const spec = WIDGET_SPEC[w.type];
            const Icon = WIDGET_ICON[w.type];
            const metricsLabel =
              spec.metrics.max === 0
                ? spec.group === "table" || w.type === "state-pie"
                  ? (w.options.machine ?? null)
                  : null
                : w.metrics.length
                  ? w.metrics.join(", ")
                  : "automático";
            return (
              <article
                key={w.id}
                style={riseDelay(i)}
                className={`flex min-w-0 flex-col rounded-lg border bg-base-100 p-3 transition-[border-color,box-shadow,opacity] duration-[var(--duration-base)] motion-safe:animate-rise sm:p-4 ${SPAN[w.size]} ${
                  overId === w.id && dragId !== w.id ? "border-primary ring-2 ring-primary/30" : "border-base-300"
                } ${dragId === w.id ? "opacity-50" : ""} ${arranging ? "cursor-grab" : ""}`}
                draggable={arranging}
                onDragStart={(e) => {
                  setDragId(w.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  if (overId !== w.id) setOverId(w.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dropOn(w.id);
                  setDragId(null);
                  setOverId(null);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <header className={`mb-3 flex items-start justify-between gap-2 ${arranging ? "flex-wrap" : ""}`}>
                  <div className="flex min-w-0 items-start gap-2">
                    {arranging ? (
                      <GripVertical size={16} className="mt-0.5 shrink-0 text-base-content/40" />
                    ) : (
                      <Icon size={15} className="mt-0.5 shrink-0 text-primary" />
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-[13px] font-bold leading-tight" title={w.title}>{w.title}</h3>
                      <p className="truncate text-[11px] text-base-content/55">
                        {spec.label}
                        {spec.windowed && ` · ${windowLabel(w.windowSec)}`}
                        {metricsLabel && ` · ${metricsLabel}`}
                      </p>
                    </div>
                  </div>

                  {arranging ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Segmented<AnatixWidgetSize>
                        label="Largura do bloco"
                        size="xs"
                        value={w.size}
                        onChange={(size) => update(w.id, { size })}
                        options={WIDGET_SIZES.map((sz) => ({ value: sz.key, label: sz.label, title: `Largura ${sz.label}` }))}
                      />
                      <IconButton label="Mover para antes" icon={<ArrowLeft />} size="xs" disabled={i === 0} onClick={() => move(w.id, -1)} />
                      <IconButton label="Mover para depois" icon={<ArrowRight />} size="xs" disabled={i === widgets.length - 1} onClick={() => move(w.id, 1)} />
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-0.5 [&_button]:h-7 [&_button]:px-1.5 [&_button]:text-[11px]">
                      {spec.windowed && (
                        <ToolMenu
                          label={windowLabel(w.windowSec)}
                          icon={<Timer />}
                          align="end"
                          className="[&>button]:border-transparent [&>button]:bg-transparent"
                          items={WIDGET_WINDOWS.map((opt) => ({
                            label: opt.label,
                            icon: w.windowSec === opt.value ? <Check /> : <span className="size-4" />,
                            onSelect: () => update(w.id, { windowSec: opt.value }),
                          }))}
                        />
                      )}
                      <ToolMenu
                        label={<span className="sr-only">Opções de {w.title}</span>}
                        icon={<EllipsisVertical />}
                        align="end"
                        className="[&>button]:border-transparent [&>button]:bg-transparent [&>button>svg:last-child]:hidden"
                        items={[
                          { label: "Editar", icon: <Pencil />, onSelect: () => openEditor(w) },
                          { label: "Duplicar", icon: <Copy />, onSelect: () => duplicate(w.id), disabled: full },
                          "divider",
                          ...WIDGET_SIZES.map((sz) => ({
                            label: `Largura ${sz.label}`,
                            icon: w.size === sz.key ? <Check /> : <span className="size-4" />,
                            onSelect: () => update(w.id, { size: sz.key }),
                          })),
                          "divider" as const,
                          { label: "Remover", icon: <Trash2 />, danger: true, onSelect: () => remove(w.id) },
                        ]}
                      />
                    </div>
                  )}
                </header>
                <div className={`min-w-0 flex-1 ${arranging ? "pointer-events-none select-none" : ""}`}>
                  <AnatixWidgetView widget={w} ctx={ctx} height={w.size === "sm" ? 200 : 256} />
                </div>
              </article>
            );
          })}
          {!full && !arranging && (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="flex min-h-40 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-base-300 text-[13px] text-base-content/55 transition-colors duration-[var(--duration-base)] hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Plus size={20} />
              Adicionar bloco
            </button>
          )}
        </div>
      )}

      {editing && (
        <AnatixWidgetEditor
          key={editing.key}
          dialogRef={editorRef}
          initial={editing.widget}
          ctx={ctx}
          onSave={save}
        />
      )}
      {confirmDialog}
    </div>
  );
}

function EmptyDashboard({ onAdd, onPreset }: { onAdd: () => void; onPreset: (key: string) => void }) {
  return (
    <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-4 motion-safe:animate-rise sm:p-6">
      <ToolEmpty
        icon={<LayoutDashboard />}
        title="Monte o painel do seu jeito"
        description="Combine gráficos de linha, área, barras, dispersão, histograma, medidores, radar e tabelas de estatísticas, amostras e correlação. Comece do zero ou a partir de um modelo."
        action={
          <ToolButton variant="primary" icon={<Plus />} onClick={onAdd}>
            Adicionar primeiro bloco
          </ToolButton>
        }
        className="border-0 py-4"
      />
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {DASHBOARD_PRESETS.map((p, i) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onPreset(p.key)}
            style={riseDelay(i)}
            className="flex flex-col items-start gap-1 rounded-md border border-base-300 p-3 text-left transition-colors duration-[var(--duration-fast)] hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary motion-safe:animate-rise"
          >
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Sparkles size={13} className="text-primary" /> {p.label}
            </span>
            <span className="text-[11px] leading-snug text-base-content/55">{p.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
