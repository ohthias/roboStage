"use client";

import { dayKey, formatDay } from "@/lib/day";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { BookOpen, CalendarClock, Check, CircleCheck, Trash2 } from "lucide-react";
import {
  deleteCard,
  getCardLinks,
  listEventsForCard,
  listPagesForCard,
  toggleCardAssignee,
  toggleCardDocumentLink,
  toggleCardEventLink,
  updateCard,
} from "../actions/board";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { MilestoneSelector } from "@/features/stagebook/components/labels/milestone-selector";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { TeamAvatar, AvatarStack } from "@robostage/stageui/core/Data";
import { Field, Input, PillChoice, SwitchRow, Textarea } from "@robostage/stageui/core/Form";
import { Chip } from "@robostage/stageui/core/Tag";
import type { Tone } from "@robostage/stageui/lib";
import { InlineAlert, Panel, ToolBadge, ToolButton, ToolDialog, useToolConfirm } from "@robostage/stageui/tool/Tool";
import type { MilestoneDTO } from "@/features/stagebook/types/labels";
import { CardWorkPanel } from "./card-work-panel";

import { unwrapAction } from "@/lib/action-result";
import { ToolCheckbox } from "@/components/kit";
type Card = {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  priority: string;
  milestoneId: string | null;
};
type Assignee = { userId: string; name: string | null; avatarUrl: string | null };
type CardTag = { tagId: string; name: string; color: string | null };
type TeamMember = { userId: string; name: string | null; avatarUrl: string | null; role: string };
type Milestone = { id: string; name: string; color?: string | null; dueAt: string | Date | null };

const PRIORITIES: { value: string; label: string; dot: string; tone: Tone }[] = [
  { value: "baixa", label: "Baixa", dot: "#64748b", tone: "info" },
  { value: "media", label: "Média", dot: "#2563eb", tone: "accent" },
  { value: "alta", label: "Alta", dot: "#ea580c", tone: "primary" },
  { value: "urgente", label: "Urgente", dot: "#dc2626", tone: "primary" },
];

function useCardModalController({
  boardId,
  card,
  milestones,
  onClose,
  onChanged,
}: {
  boardId: string;
  card: Card;
  milestones: Milestone[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description ?? "");
  const [priority, setPriority] = useState(card.priority);
  const [dueAt, setDueAt] = useState(card.dueAt ? card.dueAt.slice(0, 10) : "");
  const [milestoneId, setMilestoneId] = useState(card.milestoneId ?? "");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [availablePages, setAvailablePages] = useState<{ id: string; title: string; icon: string | null }[]>([]);
  const [availableEvents, setAvailableEvents] = useState<{ id: string; title: string; startAt: Date | string }[]>([]);
  const [linkedPageIds, setLinkedPageIds] = useState<string[]>([]);
  const [linkedEventIds, setLinkedEventIds] = useState<string[]>([]);
  const [milestone, setMilestone] = useState<MilestoneDTO | null>(() => {
    const found = milestones.find((m) => m.id === (card.milestoneId ?? ""));
    return found
      ? { id: found.id, name: found.name, color: found.color ?? null, description: null, dueAt: found.dueAt ? new Date(found.dueAt).toISOString() : null, criteria: [], completedAt: null }
      : null;
  });

  useEffect(() => {
    listPagesForCard().then(setAvailablePages);
    listEventsForCard().then(setAvailableEvents);
    getCardLinks(boardId, card.id).then((links) => {
      setLinkedPageIds(links.documents.map((d) => d.id));
      setLinkedEventIds(links.events.map((e) => e.id));
    });
  }, [boardId, card.id]);

  function run(fn: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível salvar.");
      }
    });
  }

  function save(patch: Partial<{ priority: string; milestoneId: string | null }> = {}) {
    if (!title.trim()) return;
    run(async () => {
      unwrapAction(
        await updateCard(boardId, card.id, {
          title,
          description,
          dueAt: dueAt || null,
          priority: patch.priority ?? priority,
          milestoneId: patch.milestoneId !== undefined ? patch.milestoneId : milestoneId || null,
        }),
      );
      onChanged();
    });
  }

  function handleDelete() {
    run(async () => {
      unwrapAction(await deleteCard(boardId, card.id));
      setConfirmDelete(false);
      onChanged();
      onClose();
    });
  }

  function toggleAssignee(userId: string) {
    run(async () => {
      unwrapAction(await toggleCardAssignee(boardId, card.id, userId));
      onChanged();
    });
  }

  function togglePageLink(pageId: string) {
    const isLinked = linkedPageIds.includes(pageId);
    setLinkedPageIds((prev) => (isLinked ? prev.filter((id) => id !== pageId) : [...prev, pageId]));
    run(async () => {
      unwrapAction(await toggleCardDocumentLink(boardId, card.id, pageId));
    });
  }

  function toggleEventLink(eventId: string) {
    const isLinked = linkedEventIds.includes(eventId);
    setLinkedEventIds((prev) => (isLinked ? prev.filter((id) => id !== eventId) : [...prev, eventId]));
    run(async () => {
      unwrapAction(await toggleCardEventLink(boardId, card.id, eventId));
    });
  }

  return {
    title, setTitle, description, setDescription, priority, setPriority, dueAt, setDueAt,
    milestoneId, setMilestoneId, isPending, error, confirmDelete, setConfirmDelete,
    availablePages, availableEvents, linkedPageIds, linkedEventIds, milestone, setMilestone,
    save, handleDelete, toggleAssignee, togglePageLink, toggleEventLink,
  };
}

export function CardModal({
  boardId,
  card,
  columnName,
  movePicker,
  assignees,
  tags,
  completed,
  completionLocked,
  onToggleCompleted,
  teamMembers,
  isTeamScope,
  milestones,
  onClose,
  onChanged,
}: {
  boardId: string;
  card: Card;
  /** Nome da coluna atual, exibido no cabeçalho. */
  columnName?: string;
  /** "Mover para outra coluna" sem arrastar (teclado e toque). */
  movePicker?: ReactNode;
  assignees: Assignee[];
  tags: CardTag[];
  /** Validação de tarefa concluída. */
  completed: boolean;
  /** A coluna atual conclui tarefas automaticamente: não dá para reabrir aqui. */
  completionLocked: boolean;
  onToggleCompleted: () => void;
  teamMembers: TeamMember[];
  isTeamScope: boolean;
  milestones: Milestone[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const {
    title, setTitle, description, setDescription, priority, setPriority, dueAt, setDueAt,
    milestoneId, setMilestoneId, isPending, error,
    availablePages, availableEvents, linkedPageIds, linkedEventIds, milestone, setMilestone,
    save, handleDelete, toggleAssignee, togglePageLink, toggleEventLink,
  } = useCardModalController({ boardId, card, milestones, onClose, onChanged });

  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const fmtEventDate = (v: Date | string) =>
    formatDay(dayKey(v), { day: "2-digit", month: "short" });
  const prio = PRIORITIES.find((p) => p.value === priority);

  async function askDelete() {
    const ok = await confirm({
      title: "Excluir card?",
      message: `“${title || card.title}” some do quadro. Páginas e eventos vinculados continuam existindo.`,
      confirmLabel: "Excluir card",
      intent: "danger",
    });
    if (ok) handleDelete();
  }

  return (
    <>
      <ToolDialog
        open
        onClose={onClose}
        size="lg"
        icon={<CircleCheck />}
        title={columnName ? `Tarefa · ${columnName}` : "Tarefa"}
        description={isPending ? "Salvando…" : "Alterações salvas automaticamente."}
        bodyClassName="max-h-[72vh]"
        footer={
          <>
            <ToolButton variant="ghost" icon={<Trash2 />} className="mr-auto hover:text-error" onClick={() => void askDelete()} disabled={isPending}>
              Excluir card
            </ToolButton>
            <ToolButton variant="primary" onClick={onClose}>
              Pronto
            </ToolButton>
          </>
        }
      >
        <div className="space-y-5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone={completed ? "success" : "ink"} dot>
              {completed ? "Concluída" : "Em andamento"}
            </ToolBadge>
            {prio && (
              <ToolBadge tone={prio.tone}>
                <span className="size-1.5 rounded-full" style={{ background: prio.dot }} />
                {prio.label}
              </ToolBadge>
            )}
            {movePicker}
            {assignees.length > 0 && (
              <AvatarStack people={assignees.map((a) => ({ name: a.name ?? "Sem nome", src: a.avatarUrl }))} size={22} max={4} className="ml-auto" />
            )}
          </div>

          <Field label="Título">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title !== card.title && save()}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              placeholder="Título do card"
              className="font-semibold"
            />
          </Field>

          <Field label="Descrição (opcional)">
            <Textarea
              rows={3}
              placeholder="Contexto, critério de pronto, links úteis…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => description !== (card.description ?? "") && save()}
              className="resize-y text-sm"
            />
          </Field>

          <div
            className={`rounded-md border px-3 transition-colors duration-[var(--duration-fast)] ${completed ? "border-success/40 bg-success/5" : "border-base-300"} ${completionLocked ? "opacity-80" : ""}`}
          >
            <SwitchRow
              label="Tarefa concluída"
              tone="success"
              description={
                completionLocked
                  ? "Esta coluna conclui automaticamente. Mova o card para outra coluna para reabri-lo."
                  : completed
                    ? "Validada como concluída — aparece em “Concluídas” na coluna."
                    : "Marque quando a tarefa estiver entregue."
              }
              checked={completed}
              onChange={() => !completionLocked && onToggleCompleted()}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-base-content/80">Prioridade</p>
            <PillChoice
              label="Prioridade"
              size="sm"
              tone="primary"
              value={priority}
              onChange={(value) => {
                setPriority(value);
                save({ priority: value });
              }}
              options={PRIORITIES.map((p) => ({
                value: p.value,
                label: (
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full ring-1 ring-white/60" style={{ background: p.dot }} />
                    {p.label}
                  </span>
                ),
              }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prazo de entrega (opcional)">
              <Input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                onBlur={() => dueAt !== (card.dueAt ? card.dueAt.slice(0, 10) : "") && save()}
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-base-content/80">Milestone (opcional)</span>
              <MilestoneSelector
                value={milestone}
                onChange={(m) => {
                  setMilestone(m);
                  setMilestoneId(m?.id ?? "");
                  // updateCard valida as regras da coluna (ex.: milestone exigida).
                  save({ milestoneId: m?.id ?? null });
                }}
              />
            </div>
          </div>

          {isTeamScope && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-2 text-sm font-semibold text-base-content/80">
                Responsáveis {assignees.length > 0 && <ToolBadge>{assignees.length}</ToolBadge>}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {teamMembers.map((member) => {
                  const active = assignees.some((a) => a.userId === member.userId);
                  return (
                    <Chip
                      key={member.userId}
                      active={active}
                      onClick={() => toggleAssignee(member.userId)}
                      icon={active ? <Check size={12} /> : <TeamAvatar name={member.name ?? "?"} src={member.avatarUrl ?? undefined} size={16} className="ring-0" />}
                    >
                      {member.name ?? "Sem nome"}
                    </Chip>
                  );
                })}
                {teamMembers.length === 0 && <span className="text-xs text-base-content/50">Nenhum membro na equipe.</span>}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-base-content/80">Tags</p>
            <ResourceLabels
              kind="kanban-card"
              resourceId={card.id}
              showMilestone={false}
              initialTags={tags.map((t) => ({ id: t.tagId, name: t.name, color: t.color }))}
              onChange={onChanged}
            />
            <p className="text-xs text-base-content/50">As mesmas de páginas, calendário, ThinkLab e LabTest.</p>
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-base-content/80">Recursos vinculados</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <LinkList
                icon={<BookOpen />}
                label="Páginas"
                empty="Nenhuma página."
                items={availablePages.map((p) => ({ id: p.id, label: p.title, leading: <DocIcon value={p.icon} size={16} /> }))}
                selected={linkedPageIds}
                onToggle={togglePageLink}
              />
              <LinkList
                icon={<CalendarClock />}
                label="Eventos"
                empty="Nenhum evento."
                items={availableEvents.map((ev) => ({
                  id: ev.id,
                  label: ev.title,
                  trailing: <span className="font-mono text-[10px] text-base-content/45">{fmtEventDate(ev.startAt)}</span>,
                }))}
                selected={linkedEventIds}
                onToggle={toggleEventLink}
              />
            </div>
          </div>

          <CardWorkPanel boardId={boardId} cardId={card.id} onChanged={onChanged} />

          {error && <InlineAlert type="error">{error}</InlineAlert>}
        </div>
      </ToolDialog>
      {confirmDialog}
    </>
  );
}

function LinkList({
  icon,
  label,
  empty,
  items,
  selected,
  onToggle,
}: {
  icon: React.ReactNode;
  label: string;
  empty: string;
  items: { id: string; label: string; leading?: React.ReactNode; trailing?: React.ReactNode }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const count = items.filter((i) => selected.includes(i.id)).length;
  return (
    <Panel title={label} icon={icon} actions={count > 0 ? <ToolBadge tone="primary">{count}</ToolBadge> : undefined} padded={false}>
      <div className="flex max-h-36 flex-col gap-0.5 overflow-y-auto p-1.5">
        {items.length === 0 ? (
          <span className="px-1.5 py-1 text-xs text-base-content/45">{empty}</span>
        ) : (
          items.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-base-content/[0.05]">
              <ToolCheckbox size="xs" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} />
              {item.leading}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.trailing}
            </label>
          ))
        )}
      </div>
    </Panel>
  );
}
