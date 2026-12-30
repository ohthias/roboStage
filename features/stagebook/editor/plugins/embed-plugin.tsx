"use client";

import { dayKey, floatingDay, formatDay, formatDue } from "@/lib/day";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $createParagraphNode,
  $getNodeByKey,
  $getRoot,
  $isElementNode,
  COMMAND_PRIORITY_LOW,
  createCommand,
  type LexicalCommand,
} from "lexical";
import {
  Camera,
  CalendarDays,
  FlaskConical,
  KanbanSquare,
  Loader2,
  Plus,
  Search,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { getModeDefinition } from "@/features/labtest/lib/modes";
import {
  linkDocumentToEmbed,
  listEmbeddableCards,
  listEmbeddableEvents,
  listEmbeddableLabTests,
  listEmbeddableThinkLabs,
  listEmbeddableQuickbrickDiagrams,
  listEmbeddableQuickbrickPhotos,
} from "@/features/stagebook/documents/actions/embeds";
import { createBoard } from "@/features/thinklab/actions/thinklab";
import { $createEmbedNode } from "../nodes/embed-node";
import { EVENT_TYPE_COLOR } from "@/features/stagebook/calendar/lib/constants";
import {
  EMBED_LABELS,
  type CardPickerItem,
  type EmbedKind,
  type EmbedOptions,
  type EventPickerItem,
  type LabTestPickerItem,
  type PickerItemMap,
  type ThinkLabPickerItem,
  type QuickbrickDiagramPickerItem,
  type QuickbrickPhotoPickerItem,
} from "../embeds/embed-types";
import { DIAGRAM_META } from "@/features/quickbrick/notebook/lib/notebook";
import { Network, Puzzle } from "lucide-react";
import { ResourcePicker } from "@/features/engrena/connections/components/resource-picker";
import { isResourceKind } from "@/features/engrena/shared/resources";
import { DiagramIcon } from "@/features/quickbrick/notebook/components/diagram-icon";
import { ToolDialog } from "@robostage/stageui/tool/Tool";

export type OpenEmbedPickerPayload = {
  kind: EmbedKind;
  /** Blocos do Engrena: tipos de recurso aceitos no seletor (e título dele). */
  resourceKinds?: string[];
  pickerTitle?: string;
  /** Bloco (chave do nó) onde o menu "/" foi aberto — o embed entra ali. */
  anchorKey: string | null;
};

export const OPEN_EMBED_PICKER_COMMAND: LexicalCommand<OpenEmbedPickerPayload> =
  createCommand("OPEN_EMBED_PICKER_COMMAND");

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

type PickerConfig<K extends EmbedKind> = {
  icon: LucideIcon;
  title: string;
  placeholder: string;
  empty: string;
  load: () => Promise<PickerItemMap[K][]>;
  id: (item: PickerItemMap[K]) => string;
  label: (item: PickerItemMap[K]) => string;
  searchText: (item: PickerItemMap[K]) => string;
  options?: (item: PickerItemMap[K]) => EmbedOptions;
  row: (item: PickerItemMap[K]) => ReactNode;
};

const PICKERS: { [K in EmbedKind]: PickerConfig<K> } = {
  "kanban-card": {
    icon: KanbanSquare,
    title: "Inserir card do Kanban",
    placeholder: "Buscar card, board ou coluna…",
    empty: "Nenhum card encontrado neste espaço.",
    load: listEmbeddableCards,
    id: (c) => c.id,
    label: (c) => c.title,
    searchText: (c: CardPickerItem) => `${c.title} ${c.boardName} ${c.columnName}`,
    options: (c: CardPickerItem) => ({ boardId: c.boardId }),
    row: (c: CardPickerItem) => (
      <>
        <span className="block truncate text-sm font-medium">{c.title}</span>
        <span className="block truncate text-xs text-base-content/50">
          {c.boardName} › {c.columnName}
          {c.dueAt ? ` · prazo ${formatDue(c.dueAt)}` : ""}
        </span>
      </>
    ),
  },
  "calendar-event": {
    icon: CalendarDays,
    title: "Inserir evento do calendário",
    placeholder: "Buscar evento…",
    empty: "Nenhum evento encontrado neste espaço.",
    load: async () => {
      const items = await listEmbeddableEvents();
      const now = Date.now();
      const upcoming = items
        .filter((e) => new Date(e.endAt ?? e.startAt).getTime() >= now)
        .sort((a, b) => +new Date(a.startAt) - +new Date(b.startAt));
      const past = items
        .filter((e) => new Date(e.endAt ?? e.startAt).getTime() < now)
        .sort((a, b) => +new Date(b.startAt) - +new Date(a.startAt));
      return [...upcoming, ...past];
    },
    id: (e) => e.id,
    label: (e) => e.title,
    searchText: (e: EventPickerItem) => `${e.title} ${e.type} ${formatDay(e.allDay ? floatingDay(e.startAt) : dayKey(e.startAt), { day: "2-digit", month: "short", year: "numeric" })}`,
    row: (e: EventPickerItem) => (
      <span className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: e.color ?? EVENT_TYPE_COLOR[e.type] ?? EVENT_TYPE_COLOR.outro }}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{e.title}</span>
          <span className="block truncate text-xs text-base-content/50">
            {formatDay(e.allDay ? floatingDay(e.startAt) : dayKey(e.startAt), { day: "2-digit", month: "short", year: "numeric" })}
            {e.allDay ? " · dia inteiro" : ""}
          </span>
        </span>
      </span>
    ),
  },
  "labtest-chart": {
    icon: FlaskConical,
    title: "Inserir gráfico do LabTest",
    placeholder: "Buscar teste…",
    empty: "Você ainda não criou nenhum teste no LabTest.",
    load: listEmbeddableLabTests,
    id: (t) => t.id,
    label: (t) => t.name,
    searchText: (t: LabTestPickerItem) => `${t.name} ${getModeDefinition(t.mode as never).label} ${t.season ?? ""}`,
    row: (t: LabTestPickerItem) => (
      <>
        <span className="block truncate text-sm font-medium">{t.name}</span>
        <span className="block truncate text-xs text-base-content/50">
          {getModeDefinition(t.mode as never).label}
          {t.season ? ` · ${t.season}` : ""} · atualizado em {shortDate(t.updatedAt)}
        </span>
      </>
    ),
  },
  "thinklab-board": {
    icon: Shapes,
    title: "Inserir quadro do ThinkLab",
    placeholder: "Buscar quadro…",
    empty: "Nenhum quadro encontrado neste espaço.",
    load: listEmbeddableThinkLabs,
    id: (b) => b.id,
    label: (b) => b.name,
    searchText: (b: ThinkLabPickerItem) => `${b.name} ${b.description ?? ""}`,
    row: (b: ThinkLabPickerItem) => (
      <>
        <span className="block truncate text-sm font-medium">{b.name}</span>
        <span className="block truncate text-xs text-base-content/50">
          {b.description || `Atualizado em ${shortDate(b.updatedAt)}`}
        </span>
      </>
    ),
  },
  "quickbrick-photo": {
    icon: Camera,
    title: "Inserir foto do robô (QuickBrick)",
    placeholder: "Buscar por caderno, robô ou versão…",
    empty: "Nenhuma foto do robô nos cadernos do QuickBrick deste espaço.",
    load: listEmbeddableQuickbrickPhotos,
    id: (p) => p.id,
    label: (p) => p.title || `${p.robotName ?? p.notebookName} — ${shortDate(p.takenAt)}`,
    searchText: (p: QuickbrickPhotoPickerItem) =>
      `${p.title ?? ""} ${p.notebookName} ${p.robotName ?? ""} ${shortDate(p.takenAt)}`,
    options: (p: QuickbrickPhotoPickerItem) => ({ notebookId: p.notebookId, size: "medium" }),
    row: (p: QuickbrickPhotoPickerItem) => (
      <span className="flex items-center gap-3">
        {p.thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.thumbUrl} alt="" loading="lazy" className="h-11 w-14 shrink-0 rounded-md bg-base-200 object-cover" />
        ) : (
          <span className="grid h-11 w-14 shrink-0 place-items-center rounded-md bg-base-200">
            <Camera size={16} className="text-base-content/40" />
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{p.title || "Versão sem título"}</span>
          <span className="block truncate text-xs text-base-content/50">
            {p.robotName ? `${p.robotName} · ` : ""}
            {p.notebookName} · {shortDate(p.takenAt)}
          </span>
        </span>
      </span>
    ),
  },
  "quickbrick-diagram": {
    icon: Shapes,
    title: "Inserir diagrama do QuickBrick",
    placeholder: "Buscar diagrama ou caderno…",
    empty: "Nenhum diagrama nos cadernos do QuickBrick deste espaço.",
    load: listEmbeddableQuickbrickDiagrams,
    id: (d) => d.id,
    label: (d) => d.title,
    searchText: (d: QuickbrickDiagramPickerItem) =>
      `${d.title} ${d.notebookName} ${DIAGRAM_META[d.kind].label}`,
    options: (d: QuickbrickDiagramPickerItem) => ({ notebookId: d.notebookId, size: "full" }),
    row: (d: QuickbrickDiagramPickerItem) => (
      <span className="flex items-center gap-3">
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white"
          style={{ background: DIAGRAM_META[d.kind].color }}
        >
          <DiagramIcon kind={d.kind} className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{d.title}</span>
          <span className="block truncate text-xs text-base-content/50">
            {DIAGRAM_META[d.kind].label} · {d.notebookName} · {d.summary}
          </span>
        </span>
      </span>
    ),
  },
  // Escolhidos pelo seletor do Engrena (ResourcePicker), não por esta lista.
  "engrena-block": {
    icon: Puzzle,
    title: "Inserir recurso conectado",
    placeholder: "",
    empty: "",
    load: async () => [],
    id: (i) => i.id,
    label: (i) => i.title,
    searchText: (i) => i.title,
    row: (i) => <span>{i.title}</span>,
  },
  "engrena-related": {
    icon: Network,
    title: "Relacionados",
    placeholder: "",
    empty: "",
    load: async () => [],
    id: (i) => i.id,
    label: (i) => i.title,
    searchText: (i) => i.title,
    row: (i) => <span>{i.title}</span>,
  },
};

function EmbedPickerDialog({
  kind,
  onPick,
  onClose,
}: {
  kind: EmbedKind;
  onPick: (kind: EmbedKind, id: string, label: string, options: EmbedOptions) => void;
  onClose: () => void;
}) {
  // O mapa é indexado por tipo; aqui o tipo é dinâmico, então tratamos como genérico.
  const config = PICKERS[kind] as unknown as PickerConfig<EmbedKind>;
  const [items, setItems] = useState<PickerItemMap[EmbedKind][] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    config
      .load()
      .then((rows) => alive && setItems(rows))
      .catch((err: unknown) => alive && setError(err instanceof Error ? err.message : "Erro ao carregar."));
    return () => {
      alive = false;
    };
  }, [config]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const tokens = normalize(query).split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return items;
    return items.filter((item) => {
      const hay = normalize(config.searchText(item));
      return tokens.every((t) => hay.includes(t));
    });
  }, [items, query, config]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (index: number) => {
    const item = filtered[index];
    if (item) onPick(kind, config.id(item), config.label(item), config.options?.(item) ?? {});
  };

  const Icon = config.icon;

  return (
    <ToolDialog open size="md" onClose={onClose} title={config.title} icon={<Icon />} bodyClassName="p-0">
    <div
      className="flex max-h-[60vh] flex-col"
      onKeyDown={(e) => {
        // Só a busca comanda a lista: nos botões, Enter e setas são deles.
        if (!(e.target instanceof HTMLInputElement)) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActive((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setActive((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter") {
          e.preventDefault();
          choose(active);
        }
      }}
    >
        <label className="flex items-center gap-2 border-b border-base-200 px-4 py-2.5">
          <Search size={15} className="text-base-content/40" />
          <input
            autoFocus
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={config.placeholder}
            aria-label={config.placeholder || config.title}
            className="w-full bg-transparent text-sm outline-none placeholder:text-base-content/35"
          />
        </label>

        {kind === "thinklab-board" && <NewDrawing onCreated={(id, label) => onPick(kind, id, label, {})} />}
        <div ref={listRef} className="min-h-40 flex-1 overflow-y-auto p-1.5" role="listbox" aria-label={config.title}>
          {error ? (
            <p className="px-3 py-8 text-center text-sm text-error">{error}</p>
          ) : !items ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-base-content/50">
              <Loader2 size={15} className="animate-spin" /> Carregando…
            </div>
          ) : filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-base-content/50">
              {items.length === 0 ? config.empty : "Nenhum resultado para a busca."}
            </p>
          ) : (
            filtered.map((item, i) => (
              <button
                key={config.id(item)}
                type="button"
                role="option"
                aria-selected={i === active}
                data-idx={i}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
                className={`block w-full rounded-lg px-3 py-2 text-left transition-colors ${
                  i === active ? "bg-base-200" : "hover:bg-base-200/60"
                }`}
              >
                {config.row(item)}
              </button>
            ))
          )}
        </div>
    </div>
    </ToolDialog>
  );
}

/** Desenho que ainda não existe: nasce ligado a esta página e abre no ThinkLab, em outra aba. */
function NewDrawing({ onCreated }: { onCreated: (id: string, label: string) => void }) {
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);
  const create = async () => {
    // A aba precisa abrir no próprio clique; o endereço chega depois.
    const tab = window.open("", "_blank");
    setBusy(true);
    const result = await createBoard({ name: "Desenho da página" }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setBusy(false);
    if (!result.ok) {
      tab?.close();
      addToast(result.error, "error");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = `/dashboard/thinklab/${result.data.id}`;
    }
    onCreated(result.data.id, "Desenho da página");
  };
  return (
    <button type="button" disabled={busy} onClick={() => void create()} className="mx-1.5 mt-1.5 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-base-200/60 disabled:opacity-60">
      {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Criar um desenho novo
    </button>
  );
}

/**
 * Seletor + inserção dos blocos embed. O menu "/" dispara
 * OPEN_EMBED_PICKER_COMMAND; ao escolher um item, o bloco entra no lugar do
 * parágrafo vazio (ou logo abaixo do bloco atual).
 */
export function EmbedPlugin({ documentId }: { documentId: string }) {
  const [editor] = useLexicalComposerContext();
  const { addToast } = useToast();
  const [open, setOpen] = useState<OpenEmbedPickerPayload | null>(null);

  const insertAt = useCallback(
    (anchorKey: string | null, kind: EmbedKind, refId: string, label: string, options: EmbedOptions) => {
      editor.update(() => {
        const node = $createEmbedNode(kind, refId, label, options);
        const anchor = anchorKey ? $getNodeByKey(anchorKey) : null;

        if (anchor && anchor.isAttached()) {
          const isEmptyParagraph =
            anchor.getType() === "paragraph" &&
            $isElementNode(anchor) &&
            anchor.getTextContentSize() === 0;
          if (isEmptyParagraph) anchor.replace(node);
          else anchor.insertAfter(node);
        } else {
          $getRoot().append(node);
        }

        // Sempre sobra um parágrafo depois do bloco para continuar escrevendo.
        let next = node.getNextSibling();
        if (!next || !$isElementNode(next)) {
          next = $createParagraphNode();
          node.insertAfter(next);
        }
        if ($isElementNode(next)) next.selectStart();
      });
      editor.focus();

      if (kind === "kanban-card" || kind === "calendar-event") {
        linkDocumentToEmbed(documentId, kind, refId)
          .then(() =>
            addToast(
              `${EMBED_LABELS[kind]} inserido. Esta página agora aparece nos vínculos dele.`,
              "success",
            ),
          )
          .catch((err) => console.warn("Não foi possível vincular a página ao item", err));
      }
    },
    [addToast, documentId, editor],
  );

  useEffect(
    () =>
      editor.registerCommand(
        OPEN_EMBED_PICKER_COMMAND,
        (payload) => {
          // "Relacionados" não tem seletor: o bloco aponta para esta própria página.
          if (payload.kind === "engrena-related") insertAt(payload.anchorKey, "engrena-related", documentId, "Relacionados", {});
          else setOpen(payload);
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
    [editor, insertAt, documentId],
  );

  const close = useCallback(() => {
    setOpen(null);
    editor.focus();
  }, [editor]);

  const handlePick = useCallback(
    (kind: EmbedKind, refId: string, label: string, options: EmbedOptions) => {
      const anchorKey = open?.anchorKey ?? null;
      setOpen(null);
      insertAt(anchorKey, kind, refId, label, options);
    },
    [insertAt, open],
  );

  if (!open || open.kind === "engrena-related") return null;
  if (open.kind === "engrena-block") {
    return (
      <ResourcePicker
        open
        onClose={close}
        title={open.pickerTitle ?? "Inserir recurso conectado"}
        description="O bloco mostra sempre os dados atuais do recurso, com as permissões de quem lê a página."
        kinds={(open.resourceKinds ?? []).filter(isResourceKind)}
        onPick={({ resource }) => handlePick("engrena-block", `${resource.kind}:${resource.id}`, resource.title, { resourceKind: resource.kind })}
      />
    );
  }
  return <EmbedPickerDialog kind={open.kind} onPick={handlePick} onClose={close} />;
}
