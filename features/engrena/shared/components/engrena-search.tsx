"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Loader2, Search, X } from "lucide-react";
import { searchEngrena, type SearchGroup } from "../actions";
import { RESOURCE_LABEL, RESOURCE_PLURAL, RESOURCE_TOOL, type ResourceKind } from "../resources";
import { ResourceIcon } from "./resource-icon";
import { QUICK_CREATE, useQuickCreate } from "./quick-create";
import { useDialogBehavior } from "@/components/stage/core/dialog-behavior";

type Row =
  | { type: "result"; key: string; kind: ResourceKind; title: string; icon: string | null; context: string | null; href: string }
  | { type: "create"; key: string; index: number };

const FILTERS: Array<{ id: string; label: string; kinds: ResourceKind[] }> = [
  { id: "tudo", label: "Tudo", kinds: [] },
  { id: "projetos", label: "Projetos", kinds: ["project"] },
  { id: "docs", label: "Documentos", kinds: ["document", "folder", "journal"] },
  { id: "tarefas", label: "Tarefas", kinds: ["board", "card"] },
  { id: "plano", label: "Agenda e metas", kinds: ["event", "milestone"] },
  { id: "lab", label: "Experimentos", kinds: ["test", "thinklab", "quickbrick"] },
];

/**
 * Busca unificada do Engrena (Ctrl/Cmd + K) e criação rápida.
 * Dentro de uma página do editor o atalho é do editor (paleta de blocos);
 * o botão da barra superior abre esta busca em qualquer lugar.
 */
export function EngrenaSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "k") return;
      if (document.body.dataset.localPalette === "1") return;
      e.preventDefault();
      setOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-sm btn-ghost gap-2 border border-base-300 bg-base-100 px-2 font-normal text-base-content/55 hover:text-base-content sm:w-56 sm:justify-start sm:px-3"
        aria-label="Buscar no Engrena (Ctrl + K)"
        title="Buscar no Engrena (Ctrl + K)"
      >
        <Search size={16} />
        <span className="hidden sm:inline">Buscar…</span>
        <kbd className="kbd kbd-xs ml-auto hidden sm:inline-flex">Ctrl K</kbd>
      </button>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { create, busy } = useQuickCreate();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("tudo");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const reqId = useRef(0);

  const panelRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(true, onClose, panelRef);

  // Busca com atraso curto; respostas fora de ordem são descartadas.
  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) return;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      const kinds = FILTERS.find((f) => f.id === filter)?.kinds ?? [];
      const result = await searchEngrena(query, kinds);
      if (id !== reqId.current) return;
      setLoading(false);
      if (result.ok) {
        setGroups(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
      setActive(0);
    }, 180);
    return () => clearTimeout(timer);
  }, [q, filter]);

  const searching = q.trim().length >= 2;
  const rows: Row[] = useMemo(() => {
    const results: Row[] = (q.trim().length >= 2 ? groups : []).flatMap((g) =>
      g.items.map((item) => ({
        type: "result" as const,
        key: `${item.kind}:${item.id}`,
        kind: item.kind,
        title: item.title,
        icon: item.icon,
        context: item.context,
        href: item.href,
      })),
    );
    const query = q.trim().toLowerCase();
    const creates: Row[] = QUICK_CREATE.map((_, index) => ({ type: "create" as const, key: `create:${QUICK_CREATE[index].id}`, index }));
    if (!query) return creates;
    const matching = creates.filter((row) => row.type === "create" && QUICK_CREATE[row.index].label.toLowerCase().includes(query));
    return [...results, ...(matching.length ? matching : creates.slice(0, 2))];
  }, [groups, q]);

  const choose = useCallback(
    (row: Row | undefined) => {
      if (!row) return;
      if (row.type === "result") {
        onClose();
        router.push(row.href);
      } else {
        void create(QUICK_CREATE[row.index]).then(onClose);
      }
    },
    [create, onClose, router],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(rows.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(rows[active]);
    }
  };

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const query = q.trim();
  const headerOf = (row: Row) => (row.type === "result" ? RESOURCE_PLURAL[row.kind] : "Criar");

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-base-content/30 px-3 pt-[10vh] backdrop-blur-[2px] perf-lite:backdrop-blur-none" onMouseDown={onClose}>
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Buscar no Engrena"
        className="stage-paper flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-base-300 px-4">
          {searching && loading ? <Loader2 size={18} className="animate-spin text-base-content/40" /> : <Search size={18} className="text-base-content/40" />}
          <input
            ref={inputRef}
            data-autofocus
            aria-label="Buscar projetos, páginas, tarefas e testes, ou criar algo"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Buscar projetos, páginas, tarefas, testes… ou criar algo"
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-base-content/35"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
          />
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm btn-square" aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-base-300 px-3 py-2" role="group" aria-label="Filtrar por tipo">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                inputRef.current?.focus();
              }}
              className={`btn btn-xs shrink-0 ${filter === f.id ? "btn-neutral" : "btn-ghost text-base-content/60"}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ul id={listId} role="listbox" aria-label="Resultados" className="min-h-0 flex-1 overflow-y-auto p-2">
          {searching && error && <li className="px-3 py-6 text-center text-sm text-error">{error}</li>}
          {searching && !error && !loading && groups.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-base-content/50">
              Nada encontrado para “{query}” neste espaço.
            </li>
          )}
          {rows.map((row, i) => {
            const header = headerOf(row);
            const showHeader = i === 0 || headerOf(rows[i - 1]) !== header;
            const selected = i === active;
            return (
              <li key={row.key} role="presentation">
                {showHeader && (
                  <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-base-content/40">{header}</p>
                )}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(row)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${selected ? "bg-base-200" : ""}`}
                >
                  {row.type === "result" ? (
                    <>
                      <ResourceIcon kind={row.kind} emoji={row.icon} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{row.title}</span>
                        <span className="block truncate text-xs text-base-content/50">
                          {RESOURCE_LABEL[row.kind]}
                          {row.context ? ` · ${row.context}` : ` · ${RESOURCE_TOOL[row.kind]}`}
                        </span>
                      </span>
                      {selected && <CornerDownLeft size={14} className="text-base-content/40" aria-hidden="true" />}
                    </>
                  ) : (
                    (() => {
                      const item = QUICK_CREATE[row.index];
                      return (
                        <>
                          <span className="flex size-7 items-center justify-center rounded-lg bg-base-200 text-base-content/60">
                            {busy === item.id ? <Loader2 size={14} className="animate-spin" /> : <item.Icon size={14} />}
                          </span>
                          <span className="flex-1">{item.label}</span>
                          <span className="text-xs text-base-content/40">{item.hint}</span>
                          {selected && <ArrowRight size={14} className="text-base-content/40" aria-hidden="true" />}
                        </>
                      );
                    })()
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-3 border-t border-base-300 px-4 py-2 text-[11px] text-base-content/45">
          <span><kbd className="kbd kbd-xs">↑</kbd> <kbd className="kbd kbd-xs">↓</kbd> navegar</span>
          <span><kbd className="kbd kbd-xs">Enter</kbd> abrir</span>
          <span><kbd className="kbd kbd-xs">Esc</kbd> fechar</span>
          <span className="ml-auto">Busca no espaço ativo, inclusive no texto das páginas</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
