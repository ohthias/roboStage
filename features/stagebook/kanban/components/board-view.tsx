"use client";

import { MoveSelect } from "@robostage/stageui/tool/MoveSelect";
import { createElement, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronRight,
  GitBranch,
  ListChecks,
  Repeat,
  CircleCheck,
  LayoutDashboard,
  MoreHorizontal,
  Milestone as MilestoneIcon,
  Palette,
  Pencil,
  Plus,
  Search,
  Settings2,
  Tags,
  Trash2,
} from "lucide-react";
import { AvatarStack, ChunkyProgress } from "@robostage/stageui/core/Data";
import { Chip } from "@robostage/stageui/core/Tag";
import { TaskCard, type TaskPriority } from "@robostage/stageui/platform/MoreCards";
import {
  IconButton,
  InlineAlert,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolMenu,
  ToolSwitch,
  useToolConfirm,
} from "@robostage/stageui/tool/Tool";
import { ColumnDialog } from "./column-dialog";
import {
  createCard,
  createColumn,
  deleteColumn,
  moveCard,
  renameColumn,
  setCardCompleted,
  updateColumnColor,
} from "../actions/board";
import { CardModal } from "./card-modal";
import { ColumnRulesModal, type ColumnRules } from "./column-rules-modal";
import { MilestonesModal } from "./milestones-modal";
import { BoardSettingsModal } from "./board-settings-modal";
import { BOARD_ICON_MAP } from "../lib/board-icons";
import { TagChip } from "@/features/stagebook/components/labels/tag-chip";
import { LabelsManagerModal } from "@/features/stagebook/components/labels/labels-manager-modal";
import { LiveRefresh } from "@/features/stagebook/components/live-refresh";
import { BoardAlternativeViews, VIEW_OPTIONS } from "./board-view-modes";
import Link from "next/link";

import { unwrapAction } from "@/lib/action-result";
import { ToolSelectBox, ToolTag } from "@/components/kit";
type Column = { id: string; name: string; position: number; color: string | null; rules: ColumnRules };
type Card = {
  id: string;
  columnId: string;
  title: string;
  description: string | null;
  position: number;
  dueAt: string | null;
  priority: string;
  milestoneId: string | null;
  completedAt: string | null;
};
type Assignee = { cardId: string; userId: string; name: string | null; avatarUrl: string | null };
type CardTag = { cardId: string; tagId: string; name: string; color: string | null };
type Tag = { id: string; name: string; color: string | null };
type Milestone = { id: string; name: string; color?: string | null; dueAt: string | Date | null };
type TeamMember = { userId: string; name: string | null; avatarUrl: string | null; role: string };

/** Prioridade do banco → prioridade do TaskCard. */
const TASK_PRIORITY: Record<string, TaskPriority> = { baixa: "baixa", media: "média", alta: "alta", urgente: "urgente" };

const PRIORITY_FILTERS = [
  { value: "all", label: "Todas" },
  { value: "urgente", label: "Urgente" },
  { value: "alta", label: "Alta" },
  { value: "media", label: "Média" },
  { value: "baixa", label: "Baixa" },
];


function isDueToday(dueAt: string | null) {
  if (!dueAt) return false;
  const due = new Date(dueAt);
  const today = new Date();
  return due.getFullYear() === today.getFullYear() && due.getMonth() === today.getMonth() && due.getDate() === today.getDate();
}

/** Prazo entre ontem e os próximos 7 dias. */
function inWeek(dueAt: string | null) {
  if (!dueAt) return false;
  const t = new Date(dueAt).getTime();
  const now = Date.now();
  return t >= now - 86_400_000 && t <= now + 7 * 86_400_000;
}

function isOverdue(dueAt: string | null) {
  if (!dueAt) return false;
  const due = new Date(dueAt);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today && !isDueToday(dueAt);
}

function formatDue(dueAt: string) {
  return new Date(dueAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "");
}

export function BoardView({
  boardId,
  boardName,
  boardDescription,
  boardIcon,
  columns,
  cards,
  assignees,
  cardTags,
  allTags,
  milestones,
  teamMembers,
  isTeamScope,
  canManageLabels,
  signals = {},
  currentUserId = null,
}: {
  boardId: string;
  boardName: string;
  boardDescription: string | null;
  boardIcon: string | null;
  columns: Column[];
  cards: Card[];
  assignees: Assignee[];
  cardTags: CardTag[];
  allTags: Tag[];
  milestones: Milestone[];
  teamMembers: TeamMember[];
  isTeamScope: boolean;
  /** Pode excluir/mesclar tags e milestones (owner/mentor em equipes). */
  canManageLabels: boolean;
  /** Engrena: subtarefas, bloqueio por dependência e repetição de cada card. */
  signals?: Record<string, { subtasks: [number, number]; blocked: number; recurring: boolean }>;
  currentUserId?: string | null;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [tagsModalOpen, setTagsModalOpen] = useState(false);
  const [rulesColumn, setRulesColumn] = useState<Column | null>(null);
  const [milestonesModalOpen, setMilestonesModalOpen] = useState(false);
  const [boardSettingsOpen, setBoardSettingsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"kanban" | "list" | "calendar" | "timeline">("kanban");
  // Atualização otimista do check de conclusão (o servidor confirma no refresh).
  const [completionOverride, setCompletionOverride] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [editingColumn, setEditingColumn] = useState<Column | null>(null);
  const [dragColumnId, setDragColumnId] = useState<string | null>(null);
  // Movimento pelo teclado: o card muda de lugar no DOM e perderia o foco.
  const refocusCardId = useRef<string | null>(null);
  const [moveMessage, setMoveMessage] = useState("");
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [dueFilter, setDueFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [hideDone, setHideDone] = useState(false);
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  const isCompleted = (card: Card) => completionOverride[card.id] ?? Boolean(card.completedAt);

  const cardsByColumn = useMemo(() => {
    const map = new Map<string, Card[]>();
    for (const card of cards) {
      if (!map.has(card.columnId)) map.set(card.columnId, []);
      map.get(card.columnId)!.push(card);
    }
    for (const list of map.values()) list.sort((a, b) => a.position - b.position);
    return map;
  }, [cards]);

  const assigneesByCard = useMemo(() => {
    const map = new Map<string, Assignee[]>();
    for (const a of assignees) {
      if (!map.has(a.cardId)) map.set(a.cardId, []);
      map.get(a.cardId)!.push(a);
    }
    return map;
  }, [assignees]);

  const tagsByCard = useMemo(() => {
    const map = new Map<string, CardTag[]>();
    for (const t of cardTags) {
      if (!map.has(t.cardId)) map.set(t.cardId, []);
      map.get(t.cardId)!.push(t);
    }
    return map;
  }, [cardTags]);

  function refresh() {
    router.refresh();
  }

  function handleToggleCompleted(card: Card) {
    const next = !isCompleted(card);
    setCompletionOverride((prev) => ({ ...prev, [card.id]: next }));
    startTransition(async () => {
      const result = await setCardCompleted(boardId, card.id, next);
      if (!result.ok) setNotice(result.error);
      setCompletionOverride((prev) => {
        const { [card.id]: _, ...rest } = prev;
        return rest;
      });
      refresh();
    });
  }

  function handleAddColumn() {
    const clean = newColumnName.trim();
    if (!clean) return;
    startTransition(async () => {
      unwrapAction(await createColumn(boardId, clean));
      setNewColumnName("");
      setAddingColumn(false);
      refresh();
    });
  }

  function openRules(column: Column) {
    setRulesColumn(column);
  }

  function handleAddCard(columnId: string) {
    startTransition(async () => {
      const card = unwrapAction(await createCard(boardId, columnId, "Novo card"));
      refresh();
      if (card) setSelectedCardId(card.id);
    });
  }

  async function handleDeleteColumn(column: Column) {
    const ok = await confirm({
      title: `Excluir a coluna “${column.name}”?`,
      message: "Os cards dentro dela também serão apagados.",
      confirmLabel: "Excluir coluna",
      intent: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      unwrapAction(await deleteColumn(boardId, column.id));
      refresh();
    });
  }

  useEffect(() => {
    if (!refocusCardId.current) return;
    document.querySelector<HTMLElement>(`[data-card-id="${refocusCardId.current}"]`)?.focus();
    refocusCardId.current = null;
  }, [cards]);

  /** Move um card sem arrastar (Alt + setas ou "Mover para" na tarefa). */
  function moveTo(card: Card, column: Column, prev: Card | undefined, next: Card | undefined, message: string) {
    startTransition(async () => {
      const result = await moveCard(boardId, card.id, column.id, prev?.position ?? null, next?.position ?? null);
      if (!result.ok) {
        setNotice(result.error);
        return;
      }
      refocusCardId.current = card.id;
      setMoveMessage(message);
      refresh();
    });
  }

  function moveToColumn(card: Card, column: Column) {
    if (column.id === card.columnId) return;
    moveTo(card, column, (cardsByColumn.get(column.id) ?? []).at(-1), undefined, `“${card.title}” foi para ${column.name}.`);
  }

  function moveWithKeyboard(card: Card, key: string) {
    const ci = columns.findIndex((c) => c.id === card.columnId);
    if (key === "ArrowLeft" || key === "ArrowRight") {
      const target = columns[ci + (key === "ArrowRight" ? 1 : -1)];
      if (target) moveToColumn(card, target);
      return;
    }
    const list = cardsByColumn.get(card.columnId) ?? [];
    const i = list.findIndex((c) => c.id === card.id);
    if (key === "ArrowUp" && i > 0) {
      moveTo(card, columns[ci], list[i - 2], list[i - 1], `“${card.title}” subiu para a posição ${i}.`);
    } else if (key === "ArrowDown" && i < list.length - 1) {
      moveTo(card, columns[ci], list[i + 1], list[i + 2], `“${card.title}” desceu para a posição ${i + 2}.`);
    }
  }

  function dropOnColumnEnd(columnId: string) {
    if (!draggedCardId) return;
    const columnCards = cardsByColumn.get(columnId) ?? [];
    const last = columnCards[columnCards.length - 1];
    startTransition(async () => {
      const result = await moveCard(boardId, draggedCardId, columnId, last?.position ?? null, null);
      if (!result.ok) setNotice(result.error);
      setDraggedCardId(null);
      refresh();
    });
  }

  function dropBeforeCard(columnId: string, targetCard: Card) {
    if (!draggedCardId || draggedCardId === targetCard.id) return;
    const columnCards = cardsByColumn.get(columnId) ?? [];
    const idx = columnCards.findIndex((c) => c.id === targetCard.id);
    const prev = columnCards[idx - 1];
    startTransition(async () => {
      const result = await moveCard(boardId, draggedCardId, columnId, prev?.position ?? null, targetCard.position);
      if (!result.ok) setNotice(result.error);
      setDraggedCardId(null);
      refresh();
    });
  }

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;

  // Filtros só do quadro (não mexem no servidor).
  const q = query.trim().toLowerCase();
  const visible = (card: Card) =>
    (priorityFilter === "all" || card.priority === priorityFilter) &&
    (assigneeFilter === "all" ||
      (assigneeFilter === "none"
        ? !(assigneesByCard.get(card.id) ?? []).length
        : (assigneesByCard.get(card.id) ?? []).some((a) => a.userId === (assigneeFilter === "me" ? currentUserId : assigneeFilter)))) &&
    (tagFilter === "all" || (tagsByCard.get(card.id) ?? []).some((t) => t.tagId === tagFilter)) &&
    (dueFilter === "all" ||
      (dueFilter === "late" && !isCompleted(card) && isOverdue(card.dueAt)) ||
      (dueFilter === "today" && isDueToday(card.dueAt)) ||
      (dueFilter === "week" && inWeek(card.dueAt)) ||
      (dueFilter === "none" && !card.dueAt)) &&
    (statusFilter === "all" ||
      (statusFilter === "open" && !isCompleted(card)) ||
      (statusFilter === "done" && isCompleted(card)) ||
      (statusFilter === "blocked" && (signals[card.id]?.blocked ?? 0) > 0)) &&
    (!q || `${card.title} ${card.description ?? ""}`.toLowerCase().includes(q));
  const filtering =
    priorityFilter !== "all" || assigneeFilter !== "all" || tagFilter !== "all" || dueFilter !== "all" || statusFilter !== "all" || Boolean(q);

  const totalCards = cards.length;
  const doneCount = cards.filter((c) => isCompleted(c)).length;
  const overdueCount = cards.filter((c) => !isCompleted(c) && isOverdue(c.dueAt)).length;
  const todayCount = cards.filter((c) => !isCompleted(c) && isDueToday(c.dueAt)).length;
  const people = useMemo(() => {
    const seen = new Map<string, { name: string; src: string | null }>();
    for (const a of assignees) if (!seen.has(a.userId)) seen.set(a.userId, { name: a.name ?? "Sem nome", src: a.avatarUrl });
    return [...seen.values()];
  }, [assignees]);

  function cardSignals(cardId: string) {
    const sig = signals[cardId];
    if (!sig) return [];
    const out = [];
    if (sig.blocked > 0)
      out.push(
        <ToolTag key="blocked" tone="warning" className="h-4 px-1 text-[10px] gap-0.5" title={`${sig.blocked} pré-requisito(s) aberto(s)`}>
          <GitBranch size={9} /> bloqueado
        </ToolTag>,
      );
    if (sig.subtasks[1] > 0)
      out.push(
        <ToolTag key="subs" tone="paper" className="h-4 px-1 text-[10px] gap-0.5" title="Subtarefas concluídas">
          <ListChecks size={9} /> {sig.subtasks[0]}/{sig.subtasks[1]}
        </ToolTag>,
      );
    if (sig.recurring)
      out.push(
        <ToolTag key="rec" tone="paper" className="h-4 px-1 text-[10px]" title="Tarefa recorrente">
          <Repeat size={9} />
        </ToolTag>,
      );
    return out;
  }

  function renderCard(card: Card, column: Column, compact = false) {
    const cardAssignees = assigneesByCard.get(card.id) ?? [];
    const cardTagList = tagsByCard.get(card.id) ?? [];
    const done = isCompleted(card);
    const dueToday = !done && isDueToday(card.dueAt);
    const overdue = !done && isOverdue(card.dueAt);
    const locked = Boolean(column.rules?.autoComplete);
    return (
      <TaskCard
        key={card.id}
        title={card.title}
        priority={TASK_PRIORITY[card.priority] ?? "média"}
        people={cardAssignees.map((a) => ({ name: a.name ?? "Sem nome", src: a.avatarUrl }))}
        due={card.dueAt ? (dueToday ? "Hoje" : formatDue(card.dueAt)) : undefined}
        late={overdue}
        dueTone={dueToday ? "today" : undefined}
        tagSlot={[
          ...cardTagList.map((t) => <TagChip key={t.tagId} tag={t} size="xs" />),
          ...cardSignals(card.id),
        ]}
        done={done}
        compact={compact}
        onToggleDone={() => handleToggleCompleted(card)}
        toggleLocked={locked}
        draggable
        tabIndex={0}
        aria-roledescription="tarefa"
        data-card-id={card.id}
        aria-label={card.title}
        aria-describedby="kanban-teclado"
        aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelectedCardId(card.id);
          } else if (e.altKey && e.key.startsWith("Arrow")) {
            e.preventDefault(); // Alt + ← é "voltar" no navegador
            moveWithKeyboard(card, e.key);
          }
        }}
        onDragStart={() => setDraggedCardId(card.id)}
        onDragEnd={() => setDraggedCardId(null)}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dropBeforeCard(column.id, card);
        }}
        onClick={() => setSelectedCardId(card.id)}
        className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${draggedCardId === card.id ? "opacity-40" : ""}`}
      />
    );
  }

  return (
    <div className="flex dash-screen flex-col">
      <LiveRefresh />
      <p id="kanban-teclado" className="sr-only">
        Enter abre. Alt + setas move a tarefa entre colunas e posições.
      </p>
      <p role="status" className="sr-only">
        {moveMessage}
      </p>

      <header className="space-y-4 px-4 pt-6 sm:px-8 motion-safe:animate-rise">
        <nav className="stage-kicker flex items-center gap-1 text-base-content/45" aria-label="Navegação">
          <Link href="/dashboard/kanban" className="hover:text-primary">/ Kanban</Link>
          <span className="truncate">/ {boardName}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="stage-noise grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-base-content text-base-100 shadow-[3px_3px_0_0_var(--stage-shadow)]">
              {createElement((boardIcon && BOARD_ICON_MAP.get(boardIcon)) || LayoutDashboard, { size: 22, strokeWidth: 1.8 })}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-black tracking-tight sm:text-3xl">{boardName}</h1>
              {boardDescription && <p className="mt-0.5 max-w-2xl truncate text-[13px] text-base-content/55">{boardDescription}</p>}
            </div>
          </div>
          <div role="toolbar" aria-label="Ações do board" className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" icon={<Tags />} onClick={() => setTagsModalOpen(true)}>
              <span className="max-md:sr-only">Tags</span>
            </ToolButton>
            <ToolButton variant="ghost" icon={<MilestoneIcon />} onClick={() => setMilestonesModalOpen(true)}>
              <span className="max-md:sr-only">Milestones</span>
            </ToolButton>
            <ToolButton icon={<Pencil />} onClick={() => setBoardSettingsOpen(true)}>
              <span className="max-md:sr-only">Editar</span>
            </ToolButton>
          </div>
        </div>

        {/* Resumo do board */}
        <div className="grid gap-3 rounded-lg border border-base-300 bg-base-100 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <ChunkyProgress
            value={doneCount}
            max={Math.max(totalCards, 1)}
            tone={totalCards > 0 && doneCount === totalCards ? "success" : "primary"}
            label={totalCards ? `${doneCount} de ${totalCards} tarefas concluídas` : "Nenhuma tarefa ainda"}
            showValue={totalCards > 0}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge>{columns.length} colunas</ToolBadge>
            {todayCount > 0 && <ToolBadge tone="warning">{todayCount} para hoje</ToolBadge>}
            {overdueCount > 0 && (
              <ToolBadge tone="primary">
                <AlertTriangle className="size-3" /> {overdueCount} atrasada{overdueCount === 1 ? "" : "s"}
              </ToolBadge>
            )}
            {people.length > 0 && <AvatarStack people={people} size={26} max={5} className="ml-1" />}
          </div>
        </div>

        {/* Visualização e filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Visualização"
            value={viewMode}
            onChange={setViewMode}
            options={VIEW_OPTIONS.map((o) => ({ value: o.value, label: <span className="max-md:sr-only">{o.label}</span>, icon: createElement(o.icon), title: o.label }))}
          />
          <ToolInput
            icon={<Search />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tarefas"
            aria-label="Buscar tarefas"
            className="h-8 w-full sm:w-56"
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por prioridade">
            {PRIORITY_FILTERS.map((f) => (
              <Chip key={f.value} active={priorityFilter === f.value} onClick={() => setPriorityFilter(f.value)}>
                {f.label}
              </Chip>
            ))}
          </div>
          <ToolSelectBox className="h-7 text-xs w-36" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} aria-label="Filtrar por responsável">
            <option value="all">Responsável: todos</option>
            {currentUserId && <option value="me">Minhas tarefas</option>}
            <option value="none">Sem responsável</option>
            {teamMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name ?? "Sem nome"}
              </option>
            ))}
          </ToolSelectBox>
          {allTags.length > 0 && (
            <ToolSelectBox className="h-7 text-xs w-32" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} aria-label="Filtrar por tag">
              <option value="all">Tag: todas</option>
              {allTags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </ToolSelectBox>
          )}
          <ToolSelectBox className="h-7 text-xs w-32" value={dueFilter} onChange={(e) => setDueFilter(e.target.value)} aria-label="Filtrar por prazo">
            <option value="all">Prazo: todos</option>
            <option value="late">Atrasadas</option>
            <option value="today">Hoje</option>
            <option value="week">Próximos 7 dias</option>
            <option value="none">Sem prazo</option>
          </ToolSelectBox>
          <ToolSelectBox className="h-7 text-xs w-32" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por status">
            <option value="all">Status: todos</option>
            <option value="open">Abertas</option>
            <option value="done">Concluídas</option>
            <option value="blocked">Bloqueadas</option>
          </ToolSelectBox>
          {viewMode === "kanban" && (
            <ToolSwitch label="Ocultar concluídas" checked={hideDone} onChange={setHideDone} className="ml-auto" />
          )}
        </div>
      </header>

      {notice && (
        <InlineAlert type="error" className="mx-4 mt-4 sm:mx-8" onClose={() => setNotice(null)}>
          {notice}
        </InlineAlert>
      )}

      <div className="flex flex-1 items-start gap-4 overflow-x-auto px-4 pb-8 pt-5 sm:px-8">
        {viewMode !== "kanban" && (
          <div className="w-full min-w-[min(42rem,100%)]">
            <BoardAlternativeViews mode={viewMode} columns={columns} cards={cards.filter(visible)} milestones={milestones} onSelectCard={setSelectedCardId} />
          </div>
        )}
        {viewMode === "kanban" && (
          <>
            {columns.map((column, ci) => {
              const columnCards = (cardsByColumn.get(column.id) ?? []).filter(visible);
              const autoComplete = Boolean(column.rules?.autoComplete);
              // Coluna de conclusão automática: tudo nela já está concluído.
              // Demais colunas: as concluídas vão para o grupo "Concluídas".
              const openCards = autoComplete ? columnCards : columnCards.filter((c) => !isCompleted(c));
              const doneCards = autoComplete ? [] : columnCards.filter((c) => isCompleted(c));
              const hasRules = Object.entries(column.rules ?? {}).some(([key, value]) => key !== "autoComplete" && (Array.isArray(value) ? value.length > 0 : Boolean(value)));
              const limit = column.rules?.maxCards ?? null;
              const allOpen = autoComplete ? (cardsByColumn.get(column.id) ?? []).length : (cardsByColumn.get(column.id) ?? []).filter((c) => !isCompleted(c)).length;
              const dragOver = dragColumnId === column.id;
              return (
                <section
                  key={column.id}
                  aria-label={column.name}
                  style={{ animationDelay: `${Math.min(ci * 50, 300)}ms`, ...(column.color ? { borderTopColor: column.color } : {}) }}
                  className={`flex max-h-full w-[min(18.5rem,calc(100vw-3rem))] shrink-0 flex-col rounded-lg border border-base-300 bg-base-200/45 motion-safe:animate-rise ${column.color ? "border-t-[3px]" : ""} ${dragOver ? "ring-2 ring-primary/30" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedCardId && dragColumnId !== column.id) setDragColumnId(column.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragColumnId(null);
                  }}
                  onDrop={() => {
                    setDragColumnId(null);
                    dropOnColumnEnd(column.id);
                  }}
                >
                  <div className="flex items-center gap-2 px-3 pb-2 pt-2.5">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-bold hover:text-primary"
                      onClick={() => setEditingColumn(column)}
                      title="Editar coluna"
                    >
                      <span className="truncate">{column.name}</span>
                      <ToolBadge tone={limit != null && allOpen >= limit ? "warning" : "ink"}>
                        {limit != null ? `${allOpen}/${limit}` : openCards.length}
                      </ToolBadge>
                      {autoComplete && <CircleCheck size={13} className="shrink-0 text-success" aria-label="Conclusão automática" />}
                      {hasRules && <Settings2 size={12} className="shrink-0 text-base-content/40" aria-label="Regras ativas" />}
                    </button>
                    <IconButton size="xs" label={`Nova tarefa em ${column.name}`} icon={<Plus />} onClick={() => handleAddCard(column.id)} />
                    <ToolMenu
                      label={
                        <>
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Opções da coluna {column.name}</span>
                        </>
                      }
                      align="end"
                      className="[&>button>svg:last-child]:hidden [&>button]:size-7 [&>button]:px-0"
                      items={[
                        { label: "Renomear e cor", icon: <Palette />, onSelect: () => setEditingColumn(column) },
                        { label: "Regras da coluna", icon: <Settings2 />, onSelect: () => openRules(column) },
                        "divider",
                        { label: "Excluir coluna", icon: <Trash2 />, danger: true, onSelect: () => void handleDeleteColumn(column) },
                      ]}
                    />
                  </div>

                  {limit != null && (
                    <div className="px-3 pb-2">
                      <ChunkyProgress value={allOpen} max={limit} tone={allOpen >= limit ? "warning" : "secondary"} showValue={false} />
                    </div>
                  )}

                  <div className="flex min-h-16 flex-col gap-2 overflow-y-auto [&>*]:shrink-0 px-2 pb-2">
                    {openCards.map((card) => renderCard(card, column))}

                    {openCards.length === 0 && (
                      <p className="rounded-md border border-dashed border-base-300 px-3 py-4 text-center text-xs text-base-content/45">
                        {filtering ? "Nada com esses filtros." : "Arraste tarefas para cá."}
                      </p>
                    )}

                    <ToolButton variant="ghost" size="xs" icon={<Plus />} className="justify-start text-base-content/55" onClick={() => handleAddCard(column.id)}>
                      Adicionar tarefa
                    </ToolButton>

                    {doneCards.length > 0 && !hideDone && (
                      <details className="group/done">
                        <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-base-content/55 hover:bg-base-content/[0.05] [&::-webkit-details-marker]:hidden">
                          <ChevronRight size={13} className="transition-transform duration-[var(--duration-fast)] group-open/done:rotate-90" />
                          Concluídas
                          <ToolBadge tone="success">{doneCards.length}</ToolBadge>
                        </summary>
                        <div className="mt-1.5 flex flex-col gap-1.5">{doneCards.map((card) => renderCard(card, column, true))}</div>
                      </details>
                    )}
                  </div>
                </section>
              );
            })}

            <div className="w-[min(18.5rem,calc(100vw-3rem))] shrink-0">
              {addingColumn ? (
                <div className="space-y-2 rounded-lg border border-base-300 bg-base-100 p-3 motion-safe:animate-pop">
                  <ToolInput aria-label="Nome da coluna"
                    autoFocus
                    placeholder="Nome da coluna"
                    value={newColumnName}
                    onChange={(e) => setNewColumnName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddColumn();
                      if (e.key === "Escape") setAddingColumn(false);
                    }}
                  />
                  <div className="flex gap-1.5">
                    <ToolButton size="xs" variant="primary" onClick={handleAddColumn} disabled={!newColumnName.trim()}>
                      Adicionar
                    </ToolButton>
                    <ToolButton size="xs" variant="ghost" onClick={() => setAddingColumn(false)}>
                      Cancelar
                    </ToolButton>
                  </div>
                </div>
              ) : (
                <ToolButton variant="ghost" icon={<Plus />} className="w-full justify-start border-dashed! border-base-300!" onClick={() => setAddingColumn(true)}>
                  Nova coluna
                </ToolButton>
              )}
            </div>
          </>
        )}
      </div>
      {boardSettingsOpen && (
        <BoardSettingsModal
          boardId={boardId}
          name={boardName}
          description={boardDescription}
          icon={boardIcon}
          onClose={() => setBoardSettingsOpen(false)}
          onSaved={refresh}
        />
      )}

      {milestonesModalOpen && (
        <MilestonesModal
          milestones={milestones}
          cards={cards}
          onClose={() => setMilestonesModalOpen(false)}
          onChanged={refresh}
        />
      )}

      {rulesColumn && (
        <ColumnRulesModal
          boardId={boardId}
          columnId={rulesColumn.id}
          columnName={rulesColumn.name}
          initialRules={rulesColumn.rules ?? {}}
          milestones={milestones}
          columns={columns.map((c) => ({ id: c.id, name: c.name }))}
          onClose={() => setRulesColumn(null)}
          onChanged={refresh}
        />
      )}

      {selectedCard && (
        <CardModal
          boardId={boardId}
          card={selectedCard}
          columnName={columns.find((c) => c.id === selectedCard.columnId)?.name}
          assignees={assigneesByCard.get(selectedCard.id) ?? []}
          tags={tagsByCard.get(selectedCard.id) ?? []}
          movePicker={
            <MoveSelect
              label={`Mover “${selectedCard.title}” para outra coluna`}
              options={columns.filter((c) => c.id !== selectedCard.columnId).map((c) => ({ value: c.id, label: c.name }))}
              onMove={(id) => {
                const target = columns.find((c) => c.id === id);
                if (target) moveToColumn(selectedCard, target);
              }}
              className="h-8 px-2 text-xs"
            />
          }
          completed={isCompleted(selectedCard)}
          completionLocked={Boolean(columns.find((c) => c.id === selectedCard.columnId)?.rules?.autoComplete)}
          onToggleCompleted={() => handleToggleCompleted(selectedCard)}
          teamMembers={teamMembers}
          milestones={milestones}
          isTeamScope={isTeamScope}
          onClose={() => setSelectedCardId(null)}
          onChanged={() => {
            router.refresh();
          }}
        />
      )}

      {editingColumn && (
        <ColumnDialog
          key={editingColumn.id}
          column={editingColumn}
          onClose={() => setEditingColumn(null)}
          onSave={(name, color) => {
            const column = editingColumn;
            setEditingColumn(null);
            startTransition(async () => {
              if (name !== column.name) unwrapAction(await renameColumn(boardId, column.id, name));
              if (color !== column.color) unwrapAction(await updateColumnColor(boardId, column.id, color));
              refresh();
            });
          }}
        />
      )}
      {confirmDialog}

      {tagsModalOpen && (
        <LabelsManagerModal
          initialTab="tags"
          canDelete={canManageLabels}
          onClose={() => {
            setTagsModalOpen(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}
