"use client";

// Barra de "Meu painel": painéis salvos deste teste (vários layouts),
// modelos da competição (reaproveitados em outros testes da mesma
// competição, neste navegador) e os painéis prontos da competição.

import { useState } from "react";
import { BookmarkPlus, Check, LayoutTemplate, Save, Sparkles, X } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import {
  newViewWidgetId,
  normalizeWidgets,
  type SavedPanel,
  type ViewPreset,
  type ViewWidget,
} from "@/features/labtest/lib/view-dashboard";

const TEMPLATE_PREFIX = "labtest:panel-templates:";
const MAX_SAVED = 8;

function readTemplates(scope: string): SavedPanel[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(TEMPLATE_PREFIX + scope) ?? "[]");
    return Array.isArray(raw)
      ? raw.flatMap((p): SavedPanel[] => {
          const widgets = normalizeWidgets(p?.widgets);
          return widgets && typeof p?.name === "string" ? [{ id: String(p.id ?? newViewWidgetId()), name: p.name.slice(0, 40), widgets }] : [];
        })
      : [];
  } catch {
    return [];
  }
}

function writeTemplates(scope: string, list: SavedPanel[]) {
  try {
    window.localStorage.setItem(TEMPLATE_PREFIX + scope, JSON.stringify(list.slice(0, MAX_SAVED)));
  } catch {
    /* sem armazenamento: o modelo só não fica salvo */
  }
}

/** Blocos com ids novos (um painel salvo nunca compartilha ids com o atual). */
const clone = (widgets: ViewWidget[]) => widgets.map((w) => ({ ...w, id: newViewWidgetId(), metrics: [...w.metrics], options: { ...w.options } }));

function NameForm({ placeholder, onSave, onCancel }: { placeholder: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name.trim().slice(0, 40));
      }}
    >
      <ToolInput
        autoFocus
        className="h-7 text-xs w-44"
        maxLength={40}
        placeholder={placeholder}
        aria-label={placeholder}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <ToolButton size="xs" variant="primary" type="submit" icon={<Check />} disabled={!name.trim()}>
        Salvar
      </ToolButton>
      <ToolButton size="xs" variant="ghost" onClick={onCancel}>
        Cancelar
      </ToolButton>
    </form>
  );
}

function Chip({ label, active, onClick, onRemove }: { label: string; active?: boolean; onClick: () => void; onRemove: () => void }) {
  return (
    <li className={`flex items-center rounded-full border text-xs ${active ? "border-primary bg-primary/10 text-primary" : "border-base-300 bg-base-100"}`}>
      <button type="button" className="py-1 pl-3 pr-1.5 font-medium" onClick={onClick}>
        {label}
      </button>
      <button type="button" className="rounded-full p-1 text-base-content/40 hover:text-error" aria-label={`Excluir ${label}`} onClick={onRemove}>
        <X className="size-3" />
      </button>
    </li>
  );
}

export function PanelLibrary({
  widgets,
  panels,
  onPanels,
  onLoad,
  templateScope,
  competition,
  presets,
  onPreset,
}: {
  widgets: ViewWidget[];
  panels: SavedPanel[];
  onPanels: (next: SavedPanel[]) => void;
  /** Troca os blocos de "Meu painel". */
  onLoad: (widgets: ViewWidget[]) => void;
  /** Escopo dos modelos (a competição/modo do teste). */
  templateScope: string;
  competition: string;
  presets: ViewPreset[];
  onPreset: (key: string) => void;
}) {
  const [templates, setTemplates] = useState<SavedPanel[]>(() => readTemplates(templateScope));
  const [naming, setNaming] = useState<"panel" | "template" | null>(null);
  const [active, setActive] = useState<string | null>(null);

  const setTemplatesAndSave = (next: SavedPanel[]) => {
    setTemplates(next);
    writeTemplates(templateScope, next);
  };

  return (
    <section aria-label="Painéis" className="flex flex-col gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Save className="size-4 text-base-content/50" />
        <span className="text-sm font-semibold">Painéis deste teste</span>
        {panels.length === 0 && <span className="text-xs text-base-content/50">Salve layouts diferentes (treino, reunião, torneio) e troque com um clique.</span>}
        <ul className="flex flex-wrap gap-1.5">
          {panels.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              active={active === p.id}
              onClick={() => {
                setActive(p.id);
                onLoad(clone(p.widgets));
              }}
              onRemove={() => onPanels(panels.filter((x) => x.id !== p.id))}
            />
          ))}
        </ul>
        {naming === "panel" ? (
          <NameForm
            placeholder="Nome do painel"
            onCancel={() => setNaming(null)}
            onSave={(name) => {
              const id = newViewWidgetId();
              onPanels([...panels.filter((p) => p.name !== name), { id, name, widgets: clone(widgets) }].slice(-MAX_SAVED));
              setActive(id);
              setNaming(null);
            }}
          />
        ) : (
          <ToolButton size="xs" icon={<BookmarkPlus />} disabled={widgets.length === 0} onClick={() => setNaming("panel")}>
            Salvar painel atual
          </ToolButton>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-base-300 pt-3">
        <LayoutTemplate className="size-4 text-base-content/50" />
        <span className="text-sm font-semibold">Modelos · {competition}</span>
        {templates.length === 0 && <span className="text-xs text-base-content/50">Um modelo vale para todos os testes desta competição neste navegador.</span>}
        <ul className="flex flex-wrap gap-1.5">
          {templates.map((t) => (
            <Chip key={t.id} label={t.name} onClick={() => onLoad(clone(t.widgets))} onRemove={() => setTemplatesAndSave(templates.filter((x) => x.id !== t.id))} />
          ))}
        </ul>
        {naming === "template" ? (
          <NameForm
            placeholder="Nome do modelo"
            onCancel={() => setNaming(null)}
            onSave={(name) => {
              setTemplatesAndSave([...templates.filter((t) => t.name !== name), { id: newViewWidgetId(), name, widgets: clone(widgets) }].slice(-MAX_SAVED));
              setNaming(null);
            }}
          />
        ) : (
          <ToolButton size="xs" icon={<BookmarkPlus />} disabled={widgets.length === 0} onClick={() => setNaming("template")}>
            Salvar como modelo
          </ToolButton>
        )}
      </div>

      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-base-300 pt-3">
          <Sparkles className="size-4 text-primary" />
          <span className="text-sm font-semibold">Prontos para {competition}</span>
          {presets.map((p) => (
            <ToolButton key={p.key} size="xs" variant="ghost" className="border border-base-300" title={p.description} onClick={() => onPreset(p.key)}>
              {p.label}
            </ToolButton>
          ))}
        </div>
      )}
    </section>
  );
}
