"use client";

import { useId, useState } from "react";
import { ChevronDown, Eraser, FolderOpen, LayoutGrid, Maximize, Rows3, Save, SlidersHorizontal, Trash2 } from "lucide-react";

import { Button, InputModal, SwitchRow, cn } from "@/components/stage";
import { MULTI_PRESETS } from "@/features/timers/lib/multi/presets";
import type { MultiPrefs, MultiView, SavedPanel, TimerTemplate } from "@/features/timers/lib/multi/types";

/* Configurações gerais, recolhidas por padrão: visualização, som, modelos e painéis salvos. */

const VIEWS: { value: MultiView; label: string; hint: string; icon: typeof LayoutGrid }[] = [
  { value: "auto", label: "Automático", hint: "Conforme o espaço", icon: LayoutGrid },
  { value: "compact", label: "Compacto", hint: "Mais timers na tela", icon: Rows3 },
  { value: "large", label: "Ampliado", hint: "Números grandes", icon: Maximize },
];

const card = "rounded-tl-[1.25rem] rounded-br-[1.25rem] rounded-tr-md rounded-bl-md border border-base-300 bg-base-100 p-4";

export function GeneralSettings({
  prefs,
  onPrefs,
  onLoad,
  panels,
  onSavePanel,
  onDeletePanel,
  onClear,
}: {
  prefs: MultiPrefs;
  onPrefs: (p: Partial<MultiPrefs>) => void;
  onLoad: (templates: TimerTemplate[], name: string) => void;
  panels: SavedPanel[];
  onSavePanel: (name: string) => void;
  onDeletePanel: (id: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const bodyId = useId();

  return (
    <section aria-label="Configurações gerais" className="mx-auto w-full max-w-6xl px-3 sm:px-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex min-h-11 w-full items-center gap-2 rounded-tl-xl rounded-br-xl border border-dashed border-base-content/25 px-4 text-left text-sm font-bold text-base-content/70 transition-colors hover:border-base-content/50 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
      >
        <SlidersHorizontal size={16} aria-hidden />
        <span className="flex-1">Modelos, visualização e painéis salvos</span>
        <ChevronDown size={18} aria-hidden className={cn("transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} />
      </button>

      {open && (
        <div id={bodyId} className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
          {/* modelos */}
          <div className={card}>
            <p className="stage-kicker mb-3 text-base-content/50">/ Modelos de painel</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {MULTI_PRESETS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onLoad(p.timers, p.title)}
                    className="group flex min-h-14 items-start gap-3 rounded-tl-lg rounded-br-lg border border-base-300 p-3 text-left transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-base-content hover:stage-shadow-sm focus-visible:outline-2 focus-visible:outline-primary motion-reduce:hover:translate-y-0"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-tl-md rounded-br-md bg-base-200 text-base-content transition-colors group-hover:bg-primary group-hover:text-primary-content">
                      <Icon size={17} aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-black">{p.title}</span>
                      <span className="block text-xs text-base-content/60">{p.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-base-content/50">Modelos só preenchem o painel. Tudo continua editável.</p>
          </div>

          <div className="space-y-3">
            {/* visualização e som */}
            <div className={card}>
              <p className="stage-kicker mb-3 text-base-content/50">/ Visualização</p>
              <div role="radiogroup" aria-label="Formato de visualização" className="grid grid-cols-3 gap-2">
                {VIEWS.map((v) => {
                  const on = prefs.view === v.value;
                  const Icon = v.icon;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => onPrefs({ view: v.value })}
                      className={cn(
                        "flex min-h-16 flex-col items-center justify-center gap-1 rounded-tl-lg rounded-br-lg border px-2 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                        on ? "stage-shadow-sm border-base-content bg-accent text-accent-content" : "border-base-300 hover:bg-base-200/60",
                      )}
                    >
                      <Icon size={16} aria-hidden />
                      <span className="text-xs font-black">{v.label}</span>
                      <span className={cn("hidden text-[10px] sm:block", on ? "opacity-80" : "text-base-content/55")}>{v.hint}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 border-t border-base-300 pt-2">
                <SwitchRow label="Silenciar todos" description="Desliga os sons de todos os timers." checked={prefs.muted} onChange={(muted) => onPrefs({ muted })} />
              </div>
            </div>

            {/* painéis salvos */}
            <div className={card}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="stage-kicker text-base-content/50">/ Meus painéis</p>
                <Button size="sm" tone="ink" iconLeft={<Save size={14} />} onClick={() => setNaming(true)}>
                  Salvar atual
                </Button>
              </div>
              {panels.length === 0 ? (
                <p className="text-sm text-base-content/55">Salve o painel atual para usar de novo no próximo treino.</p>
              ) : (
                <ul className="divide-y divide-base-300">
                  {panels.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => onLoad(p.timers, p.name)}
                        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left hover:bg-base-200/70 focus-visible:outline-2 focus-visible:outline-primary"
                        aria-label={`Carregar painel ${p.name}`}
                      >
                        <FolderOpen size={15} className="shrink-0 text-base-content/50" aria-hidden />
                        <span className="truncate text-sm font-bold">{p.name}</span>
                        <span className="ml-auto shrink-0 font-mono text-[11px] text-base-content/50">
                          {p.timers.length} {p.timers.length === 1 ? "timer" : "timers"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePanel(p.id)}
                        aria-label={`Excluir painel ${p.name}`}
                        title="Excluir"
                        className="grid size-10 shrink-0 place-items-center rounded-full text-base-content/50 hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 border-t border-base-300 pt-3">
                <Button size="sm" tone="ghost" iconLeft={<Eraser size={14} />} onClick={onClear}>
                  Recomeçar com um cronômetro
                </Button>
              </div>
            </div>

            <p className="px-1 text-[11px] leading-relaxed text-base-content/50">
              Tudo fica salvo só neste navegador. Com a aba em segundo plano, o navegador pode atrasar ou suspender os avisos sonoros; o tempo
              continua certo e o fim aparece ao voltar. Ao recarregar, timers ativos voltam pausados.
            </p>
          </div>
        </div>
      )}

      <InputModal
        open={naming}
        onClose={() => setNaming(false)}
        onSubmit={onSavePanel}
        title="Salvar painel"
        description="Guarda nomes, cores, tipos e durações dos timers atuais."
        label="Nome do painel"
        placeholder="Ex.: Treino de sábado"
        submitLabel="Salvar painel"
        validate={(v) => (v.trim().length > 60 ? "Use até 60 caracteres." : !v.trim() ? "Dê um nome ao painel." : undefined)}
      />
    </section>
  );
}
