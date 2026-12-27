"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Loader2, Search, X } from "lucide-react";
import { searchEngrena, type SearchGroup } from "../actions";
import { RESOURCE_LABEL, RESOURCE_PLURAL, RESOURCE_TOOL, type ResourceKind } from "../resources";
import { ResourceIcon } from "./resource-icon";
import { quickCreateFor, useQuickCreate } from "./quick-create";
import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import { canSeeKind } from "@/features/account/lib/capabilities";
import { useDialogBehavior } from "@robostage/stageui/core/dialog-behavior";
import { IconButton, ToolButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { Kbd } from "@robostage/stageui/core/Typography";

type Row =
  | { type: "result"; key: string; kind: ResourceKind; title: string; icon: string | null; context: string | null; href: string }
  | { type: "create"; key: string; index: number };

const FILTERS: Array<{ id: string; label: string; kinds: ResourceKind[] }> = [
  { id: "tudo", label: "Tudo", kinds: [] },
  { id: "projetos", label: "Projetos", kinds: ["project"] },
  { id: "docs", label: "Documentos", kinds: ["document", "folder", "journal"] },
  { id: "tarefas", label: "Tarefas", kinds: ["board", "card"] },
  { id: "plano", label: "Agenda e metas", kinds: ["event", "milestone"] },
  { id: "ensino", label: "Provas e questões", kinds: ["exam", "mock", "question"] },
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
      <ToolButton
        type="button"
        onClick={() => setOpen(true)}
        className="gap-2 px-2 font-normal text-base-content/55 hover:text-base-content sm:w-56 sm:justify-start sm:px-3"
        aria-label="Buscar no Engrena (Ctrl + K)"
        title="Buscar no Engrena (Ctrl + K)"
      >
        <Search size={16} />
        <span className="hidden sm:inline">Buscar…</span>
        <span className="ml-auto hidden sm:inline-flex"><Kbd>Ctrl K</Kbd></span>
      </ToolButton>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { create, busy } = useQuickCreate();
  const caps = useAccountCapabilities();
  const creatable = useMemo(() => quickCreateFor(null, caps), [caps]);
  const filters = FILTERS.map((f) => ({ ...f, kinds: f.kinds.filter((k) => canSeeKind(caps, k)) })).filter((f) => f.id === "tudo" || f.kinds.length > 0);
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
    const creates: Row[] = creatable.map((_, index) => ({ type: "create" as const, key: `create:${creatable[index].id}`, index }));
    if (!query) return creates;
    const matching = creates.filter((row) => row.type === "create" && creatable[row.index].label.toLowerCase().includes(query));
    return [...results, ...(matching.length ? matching : creates.slice(0, 2))];
  }, [groups, q, creatable]);

  const choose = useCallback(
    (row: Row | undefined) => {
      if (!row) return;
      if (row.type === "result") {
        onClose();
        router.push(row.href);
      } else {
        void create(creatable[row.index]).then(onClose);
      }
    },
    [create, creatable, onClose, router],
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
            aria-label="Buscar no Engrena ou criar algo"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={`Buscar projetos, páginas, tarefas${caps.labtest ? ", testes" : ""}… ou criar algo`}
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-base-content/35"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
          />
          <IconButton label="Fechar" icon={<X size={16} />} type="button" onClick={onClose} />
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-base-300 px-3 py-2" role="group" aria-label="Filtrar por tipo">
          {filters.map((f) => (
            <ToolButton
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                inputRef.current?.focus();
              }}
              variant="ghost" size="xs" active={filter === f.id} className={cn("shrink-0", filter === f.id ? "" : "text-base-content/60")}
            >
              {f.label}
            </ToolButton>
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
                      const item = creatable[row.index];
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
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> navegar</span>
          <span><Kbd>Enter</Kbd> abrir</span>
          <span><Kbd>Esc</Kbd> fechar</span>
          <span className="ml-auto">Busca no espaço ativo, inclusive no texto das páginas</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
