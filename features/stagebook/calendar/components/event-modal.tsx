"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Copy,
  Dumbbell,
  Flag,
  Lightbulb,
  MapPin,
  MoreHorizontal,
  Play,
  Plus,
  Smile,
  Timer,
  Trash2,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  createEvent,
  deleteEvent,
  findConflicts,
  getEventWithDocuments,
  linkDocumentToEvent,
  listPagesForLinking,
  unlinkDocumentFromEvent,
  updateEvent,
  type Conflict,
} from "../actions";
import { EVENT_STATUS, EVENT_TYPES } from "../lib/constants";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { TagSelector } from "@/features/stagebook/components/labels/tag-selector";
import { MilestoneSelector } from "@/features/stagebook/components/labels/milestone-selector";
import { ConfirmDialog } from "@/features/stagebook/components/modal";
import { DialogNote, Field, FieldGroup, FormDialog, OptionCard, ToggleRow } from "@robostage/stageui/core/FormDialog";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { DocIconPicker } from "@/features/stagebook/editor/doc-icon-picker";
import { toggleResourceTag } from "@/features/stagebook/actions/tags";
import { setResourceMilestone } from "@/features/stagebook/actions/milestones";
import { sessionFromCalendarEvent } from "@/features/stagebook/actions/training";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { unwrapAction } from "@/lib/action-result";
import { cleanEventRecurrence, REMINDER_OPTIONS } from "../lib/recurrence";
import { SeriesDialog, type SeriesScope } from "./calendar-dialogs";
import { spanOf } from "../lib/layout";
import type { CalendarCategory, CalendarEventClient } from "../types";
import { formatDay, formatTime, isDayKey, toField } from "@/lib/day";
import NectaChange from "@/features/events/components/NectaChange";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { IconButton, Segmented, ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolSpinner, ToolTextarea } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import { textLink } from "@/components/kit/TextLink";

const TYPE_ICON: Record<string, LucideIcon> = {
  treino: Dumbbell,
  reuniao: Users,
  competicao: Trophy,
  deadline: Flag,
  projeto: Lightbulb,
  evento: CalendarDays,
  outro: MoreHorizontal,
};

const fmtWhen = (value: string, allDay: boolean) =>
  isDayKey(value.slice(0, 10)) ? `${formatDay(value.slice(0, 10), { weekday: "long", day: "numeric", month: "long" })}${allDay ? "" : `, ${value.slice(11, 16)}`}` : "";

/** Valores de partida de um evento novo. Datas no formato do campo ("AAAA-MM-DDTHH:mm"). */
export type EventDraft = Partial<Omit<CalendarEventClient, "id" | "startAt" | "endAt">> & { startAt: string; endAt?: string | null; allDay: boolean };

type EventModalProps = {
  mode: "create" | "edit";
  /** Ocorrência aberta (edição). */
  event?: CalendarEventClient;
  draft?: EventDraft;
  categories: CalendarCategory[];
  onEditCategories: () => void;
  onDuplicate: (draft: EventDraft) => void;
  onClose: () => void;
  /** `day` = onde o evento ficou. */
  onSaved: (day?: string) => void;
};

const HOUR_MS = 3_600_000;
const plus = (field: string, ms: number) => new Date(Date.parse(`${field}:00Z`) + ms).toISOString().slice(0, 16);

export function EventModal(props: EventModalProps) {
  return <EventModalContent {...props} />;
}

function EventModalContent({
  mode,
  event,
  draft,
  categories,
  onEditCategories,
  onDuplicate,
  onClose,
  onSaved,
}: EventModalProps) {
  const from = event ?? draft;
  const [title, setTitle] = useState(from?.title ?? "");
  const [type, setType] = useState<string>(from?.type ?? "evento");
  const [description, setDescription] = useState(from?.description ?? "");
  const [location, setLocation] = useState(from?.location ?? "");
  const [icon, setIcon] = useState<string | null>(from?.icon ?? null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [allDay, setAllDay] = useState(from?.allDay ?? false);
  const [startAt, setStartAt] = useState(event ? toField(event.startAt, event.allDay) : draft!.startAt);
  const [endAt, setEndAt] = useState(event ? (event.endAt ? toField(event.endAt, event.allDay) : "") : (draft!.endAt ?? (draft!.allDay ? "" : plus(draft!.startAt, HOUR_MS))));
  const [status, setStatus] = useState(from?.status ?? "confirmado");
  // Engrena: repetição, lembrete e categoria.
  const initialRec = cleanEventRecurrence(from?.recurrence);
  const [recFreq, setRecFreq] = useState<string>(initialRec?.freq ?? "");
  const [recInterval, setRecInterval] = useState(initialRec?.interval ?? 1);
  const [recDays, setRecDays] = useState<number[]>(initialRec?.byWeekday ?? []);
  const [recUntil, setRecUntil] = useState(initialRec?.until ?? "");
  const [recCount, setRecCount] = useState(initialRec?.count ?? 10);
  const [recEnd, setRecEnd] = useState<"never" | "until" | "count">(initialRec?.until ? "until" : initialRec?.count ? "count" : "never");
  const [reminder, setReminder] = useState<string>(from?.reminderMinutes != null ? String(from.reminderMinutes) : "");
  const [categoryId, setCategoryId] = useState<string>(from?.categoryId ?? "");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [askScope, setAskScope] = useState<"Mudar" | "Excluir" | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  // Tags/milestone de um evento NOVO ficam aqui até o evento existir.
  const [draftTags, setDraftTags] = useState<TagDTO[]>(draft?.tags ?? []);
  const [draftMilestone, setDraftMilestone] = useState<MilestoneDTO | null>(draft?.milestone ?? null);

  const [availablePages, setAvailablePages] = useState<{ id: string; title: string; icon: string | null }[]>([]);
  const [linkedPageIds, setLinkedPageIds] = useState<string[]>([]);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const endBeforeStart = Boolean(endAt) && endAt < startAt;
  const typeMeta = EVENT_TYPES.find((t) => t.value === type) ?? EVENT_TYPES[EVENT_TYPES.length - 1];
  const series = mode === "edit" && initialRec ? event! : null;

  /** Mudou o início: o fim anda junto, com a mesma duração. */
  function changeStart(value: string) {
    if (value && startAt && endAt) setEndAt(plus(endAt, Date.parse(`${value}:00Z`) - Date.parse(`${startAt}:00Z`)));
    setStartAt(value);
  }
  function changeAllDay(on: boolean) {
    setAllDay(on);
    if (!startAt) return;
    // Dia inteiro guarda só a data; ao voltar, propõe um horário em vez de meia-noite.
    const start = `${startAt.slice(0, 10)}T${on ? "00:00" : "14:00"}`;
    setStartAt(start);
    setEndAt(on ? (endAt.slice(0, 10) > startAt.slice(0, 10) ? `${endAt.slice(0, 10)}T23:59` : "") : plus(endAt ? `${endAt.slice(0, 10)}T14:00` : start, HOUR_MS));
  }

  // Choque de horário: avisa, não impede.
  const checkable = !allDay && !!startAt && !endBeforeStart;
  useEffect(() => {
    if (!checkable) return;
    let alive = true;
    const id = setTimeout(async () => {
      const r = await findConflicts({ startAt, endAt: endAt || null, ignoreId: event?.id }).catch(() => null);
      if (alive) setConflicts(r?.ok ? r.data : []);
    }, 400);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [checkable, startAt, endAt, event?.id]);

  const whenLabel = useMemo(() => fmtWhen(startAt, allDay), [startAt, allDay]);

  /** Cria (ou reabre) a sessão de treino deste evento e vai para ela. */
  function openSession(start: boolean) {
    if (!event) return;
    setSessionError(null);
    startTransition(async () => {
      const result = await sessionFromCalendarEvent(event.id, { start });
      if (!result.ok) {
        setSessionError(result.error);
        return;
      }
      router.push(`/dashboard/team/${result.data.teamId}/treinos/${result.data.sessionId}`);
    });
  }

  useEffect(() => {
    listPagesForLinking().then(setAvailablePages);
    if (mode === "edit" && event) {
      getEventWithDocuments(event.id).then((full) => {
        if (full) setLinkedPageIds(full.documents.map((d) => d.id));
      });
    }
  }, [mode, event]);

  const payload = () => ({
    title,
    description,
    startAt,
    endAt: endAt || null,
    allDay,
    type,
    status,
    icon,
    location,
    recurrence: recFreq
      ? { freq: recFreq, interval: recInterval, byWeekday: recDays, until: recEnd === "until" ? recUntil || null : null, count: recEnd === "count" ? recCount : null }
      : null,
    reminderMinutes: reminder === "" ? null : Number(reminder),
    categoryId: categoryId || null,
  });

  function save(scope?: SeriesScope) {
    setAskScope(null);
    setError(null);
    startTransition(async () => {
      try {
        if (mode === "edit" && event) {
          unwrapAction(await updateEvent(event.id, payload(), series && scope ? { occurrence: event.startAt, scope } : {}));
        } else {
          const created = unwrapAction(await createEvent(payload()));
          for (const tag of draftTags) unwrapAction(await toggleResourceTag("calendar-event", created.id, tag.id));
          if (draftMilestone) unwrapAction(await setResourceMilestone("calendar-event", created.id, draftMilestone.id));
        }
        onSaved(startAt.slice(0, 10));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível salvar o evento.");
      }
    });
  }

  function submit() {
    if (!title.trim() || !startAt || endBeforeStart) return;
    if (series) setAskScope("Mudar");
    else save();
  }

  function handleDelete(scope?: SeriesScope) {
    if (!event) return;
    setAskScope(null);
    startTransition(async () => {
      try {
        unwrapAction(await deleteEvent(event.id, series && scope ? { occurrence: event.startAt, scope } : {}));
        setConfirmDelete(false);
        onSaved();
      } catch (err) {
        setConfirmDelete(false);
        setError(err instanceof Error ? err.message : "Não foi possível excluir o evento.");
      }
    });
  }

  function duplicate() {
    const { recurrence, ...copy } = payload();
    onDuplicate({ ...copy, recurrence, title: `${title} (cópia)`.slice(0, 160), tags: event?.tags ?? draftTags, milestone: event?.milestone ?? draftMilestone });
  }

  function toggleLink(pageId: string) {
    if (mode !== "edit" || !event) return;
    const isLinked = linkedPageIds.includes(pageId);
    const flip = (on: boolean) => setLinkedPageIds((prev) => (on ? [...prev, pageId] : prev.filter((id) => id !== pageId)));
    flip(!isLinked);
    startTransition(async () => {
      const r = await (isLinked ? unlinkDocumentFromEvent(event.id, pageId) : linkDocumentToEvent(event.id, pageId)).catch(() => null);
      if (r?.ok) return;
      flip(isLinked);
      setError(r?.error ?? "Sem conexão. A página não foi alterada.");
    });
  }

  // "Dia inteiro" troca o campo por data pura, mas o valor guardado continua
  // no formato do datetime-local para o payload não mudar.
  const dateInput = (value: string, onChange: (v: string) => void, endOfDay = false) =>
    allDay ? (
      <ToolInput
        type="date"
        className="h-9 text-sm w-full"
        value={value.slice(0, 10)}
        onChange={(e) => onChange(e.target.value ? `${e.target.value}T${endOfDay ? "23:59" : "00:00"}` : "")}
      />
    ) : (
      <ToolInput
        type="datetime-local"
        className="h-9 text-sm w-full"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );

  const canSession = mode === "edit" && event?.teamId && (event.type === "treino" || event.type === "competicao");

  return (
    <>
      <ConfirmDialog
        open={confirmDelete}
        title="Excluir evento?"
        description={`“${event?.title ?? ""}” sai do calendário de todos. Páginas e cards vinculados continuam existindo.`}
        pending={isPending}
        onConfirm={() => handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
      {askScope && series && (
        <SeriesDialog verb={askScope} day={spanOf(series).from} busy={isPending} onPick={askScope === "Mudar" ? save : handleDelete} onClose={() => setAskScope(null)} />
      )}
      <FormDialog
        open={!confirmDelete && !askScope}
        onClose={onClose}
        eyebrow="Calendário"
        title={mode === "edit" ? "Editar evento" : "Novo evento"}
        description={
          whenLabel ? (
            <span className="inline-flex items-center gap-1.5">
              {icon ? (
                <DocIcon value={icon} size={14} fallback={null} />
              ) : (
                <span className="size-2 rounded-full" style={{ background: typeMeta.color }} aria-hidden />
              )}
              {typeMeta.label}, {whenLabel}
            </span>
          ) : undefined
        }
        size="lg"
        busy={isPending || confirmDelete || !!askScope}
        closeOnEscape={!iconPickerOpen}
        onSubmit={submit}
        footer={
          <>
            {mode === "edit" ? (
              <span className="flex gap-1">
                <ToolButton
                  type="button"
                  variant="ghost" className="gap-1.5 text-error"
                  onClick={() => (series ? setAskScope("Excluir") : setConfirmDelete(true))}
                  disabled={isPending}
                >
                  <Trash2 size={14} /> Excluir
                </ToolButton>
                <ToolButton type="button" variant="ghost" onClick={duplicate} disabled={isPending} icon={<Copy />}>
                  Duplicar
                </ToolButton>
              </span>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <ToolButton type="button" variant="ghost" size="md" onClick={onClose} disabled={isPending}>
                Cancelar
              </ToolButton>
              <ToolButton
                type="submit"
                variant="primary" size="md" className="gap-2"
                disabled={isPending || !title.trim() || !startAt || endBeforeStart}
              >
                {isPending ? <ToolSpinner /> : mode === "create" && <Plus size={16} />}
                {mode === "edit" ? "Salvar" : "Criar evento"}
              </ToolButton>
            </div>
          </>
        }
      >
        <div>
          <label htmlFor="event-title" className="text-sm font-medium">
            Título do evento
          </label>
          <div className="mt-1.5 flex gap-2">
            <ToolButton
              type="button"
              data-icon-trigger
              onClick={() => setIconPickerOpen((v) => !v)}
              aria-expanded={iconPickerOpen}
              aria-label={icon ? "Trocar ícone do evento" : "Escolher ícone do evento"}
              title={icon ? "Trocar ícone" : "Escolher ícone"}
              size="md" className={cn("size-9 px-0 shrink-0", iconPickerOpen ? "ring-1 ring-primary" : "")}
            >
              {icon ? <DocIcon value={icon} size={22} fallback={null} /> : <Smile size={18} className="text-base-content/45" />}
            </ToolButton>
            <ToolInput
              id="event-title"
              className="h-9 text-sm w-full"
              placeholder="Ex.: Treino de missões — mesa oficial"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
              autoFocus
            />
          </div>
          {iconPickerOpen && (
            // O seletor das páginas é um popover absoluto; aqui ele abre em linha
            // para não ser cortado pela rolagem do modal.
            <div className="mt-2 [&>[role=dialog]]:static [&>[role=dialog]]:mt-0 [&>[role=dialog]]:w-full [&>[role=dialog]]:max-w-none [&>[role=dialog]]:rounded-tl-xl [&>[role=dialog]]:rounded-br-xl [&>[role=dialog]]:shadow-none">
              <DocIconPicker value={icon} onChange={setIcon} onClose={() => setIconPickerOpen(false)} />
            </div>
          )}
          {!iconPickerOpen && (
            <p className="mt-1 text-xs text-base-content/55">
              {icon ? (
                <>
                  Ícone aparece no calendário.{" "}
                  <button type="button" className={textLink("quiet")} onClick={() => setIcon(null)}>
                    Remover ícone
                  </button>
                </>
              ) : (
                "Toque no rosto para dar um ícone ao evento."
              )}
            </p>
          )}
        </div>

        <FieldGroup legend="Tipo">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Tipo do evento">
            {EVENT_TYPES.map((t) => {
              const Icon = TYPE_ICON[t.value] ?? MoreHorizontal;
              return (
                <OptionCard
                  key={t.value}
                  compact
                  active={type === t.value}
                  onClick={() => setType(t.value)}
                  color={t.color}
                  icon={<Icon size={16} />}
                  title={t.label}
                />
              );
            })}
          </div>
        </FieldGroup>

        <FieldGroup legend="Quando">
          <div className="space-y-3 rounded-tl-xl rounded-br-xl border border-base-300 p-3">
            <ToggleRow
              checked={allDay}
              onChange={changeAllDay}
              title="Dia inteiro"
              description="Sem horário: vale o dia todo."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Início">{dateInput(startAt, changeStart)}</Field>
              <Field label="Fim" optional>
                {dateInput(endAt, setEndAt, true)}
              </Field>
            </div>
            {endBeforeStart && <p className="text-[13px] text-error">O fim precisa ser depois do início.</p>}
            {checkable && conflicts.length > 0 && (
              <div role="status" className="border-l-2 border-warning pl-3 text-[13px]">
                <p className="font-semibold">No mesmo horário:</p>
                <ul>
                  {conflicts.map((c) => (
                    <li key={`${c.id}:${c.startAt}`}>
                      {c.title}, {formatTime(c.startAt)}
                      {c.endAt ? ` às ${formatTime(c.endAt)}` : ""}
                      {c.personal ? " (no seu espaço pessoal)" : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Field label="Situação">
              <Segmented label="Situação do evento" value={status} onChange={setStatus} options={EVENT_STATUS.map((s) => ({ value: s.value as string, label: s.label }))} />
            </Field>
          </div>
        </FieldGroup>

        <FieldGroup legend="Repetição, lembrete e categoria" hint={series ? "Ao salvar, você escolhe se a mudança vale só para este dia ou para a série." : undefined}>
          <div className="grid gap-3 rounded-tl-xl rounded-br-xl border border-base-300 p-3 sm:grid-cols-3">
            <Field label="Repete">
              <ToolSelectBox className="h-9 text-sm w-full" value={recFreq} onChange={(e) => setRecFreq(e.target.value)}>
                <option value="">Não repete</option>
                <option value="daily">Diariamente</option>
                <option value="weekly">Semanalmente</option>
                <option value="monthly">Mensalmente</option>
              </ToolSelectBox>
            </Field>
            <Field label="Lembrete" optional>
              <ToolSelectBox className="h-9 text-sm w-full" value={reminder} onChange={(e) => setReminder(e.target.value)}>
                <option value="">Sem lembrete</option>
                {REMINDER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </ToolSelectBox>
            </Field>
            <Field label="Categoria" optional>
              <ToolSelectBox className="h-9 text-sm w-full" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </ToolSelectBox>
            </Field>
            {recFreq && (
              <div className="flex flex-wrap items-center gap-2 text-sm sm:col-span-3">
                <span>A cada</span>
                <ToolInput type="number" min={1} max={30} className="w-16" value={recInterval} onChange={(e) => setRecInterval(Math.max(1, Number(e.target.value) || 1))} aria-label="Intervalo" />
                <span>{recFreq === "daily" ? "dia(s)" : recFreq === "weekly" ? "semana(s)" : "mês(es)"}</span>
                {recFreq === "weekly" &&
                  ["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
                    <IconButton label={["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][i]} icon={d} size="xs" variant="outline" active={recDays.includes(i)} key={i} type="button" onClick={() => setRecDays((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]))} />
                  ))}
                <span className="flex flex-wrap items-center gap-2 sm:basis-full">
                  <span>Termina</span>
                  <ToolSelectBox className="w-40" aria-label="Quando a repetição termina" value={recEnd} onChange={(e) => setRecEnd(e.target.value as typeof recEnd)}>
                    <option value="never">nunca</option>
                    <option value="until">numa data</option>
                    <option value="count">depois de</option>
                  </ToolSelectBox>
                  {recEnd === "until" && <ToolInput type="date" className="w-44" min={startAt.slice(0, 10)} value={recUntil} onChange={(e) => setRecUntil(e.target.value)} aria-label="Repetir até" />}
                  {recEnd === "count" && (
                    <>
                      <ToolInput type="number" min={1} max={400} className="w-20" value={recCount} onChange={(e) => setRecCount(Math.min(400, Math.max(1, Number(e.target.value) || 1)))} aria-label="Número de vezes" />
                      <span>{recCount === 1 ? "vez" : "vezes"}</span>
                    </>
                  )}
                </span>
              </div>
            )}
            <p className="text-sm sm:col-span-3">
              <button type="button" className={textLink("quiet")} onClick={onEditCategories}>
                {categories.length ? "Editar categorias" : "Criar categorias"}
              </button>
            </p>
          </div>
        </FieldGroup>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Local" optional>
            <ToolInput
              className="h-9 text-sm"
              icon={<MapPin />}
              placeholder="Ex.: Laboratório da escola"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </Field>
          <Field label="Descrição" optional>
            <ToolTextarea
              className="min-h-10 w-full"
              placeholder="Pauta, o que levar, links…"
              rows={1}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>

        <FieldGroup legend="Tags e meta" hint={series ? "Valem para a série inteira. São as mesmas das outras ferramentas." : "As mesmas de páginas, Kanban, ThinkLab e LabTest."}>
          {mode === "edit" && event ? (
            <ResourceLabels
              kind="calendar-event"
              resourceId={event.id}
              initialTags={event.tags ?? []}
              initialMilestone={event.milestone ?? null}
              onChange={() => router.refresh()}
            />
          ) : (
            <div className="space-y-2">
              <TagSelector
                value={draftTags}
                onAdd={(tag) => setDraftTags((prev) => (prev.some((t) => t.id === tag.id) ? prev : [...prev, tag]))}
                onRemove={(tag) => setDraftTags((prev) => prev.filter((t) => t.id !== tag.id))}
                onTagUpdated={(tag) => setDraftTags((prev) => prev.map((t) => (t.id === tag.id ? tag : t)))}
              />
              <MilestoneSelector value={draftMilestone} onChange={setDraftMilestone} />
            </div>
          )}
        </FieldGroup>

        {mode === "edit" && event?.nectaSlug && <NectaChange eventId={event.id} onDone={onClose} />}
        {mode === "edit" && event && (
          <ConnectionsPanel kind="event" id={event.id} className="rounded-tl-xl rounded-br-xl border border-base-300 px-3 py-2.5" />
        )}

        {mode === "edit" && (
          <FieldGroup
            legend="Páginas relacionadas"
            aside={
              linkedPageIds.length > 0 && (
                <ToolBadge tone="paper" className="font-mono">{linkedPageIds.length}</ToolBadge>
              )
            }
          >
            <div className="flex max-h-36 flex-col gap-0.5 overflow-y-auto rounded-tl-xl rounded-br-xl border border-base-300 p-1.5">
              {availablePages.length === 0 ? (
                <span className="px-1.5 py-1 text-xs text-base-content/45">Nenhuma página criada ainda.</span>
              ) : (
                availablePages.map((page) => (
                  <label
                    key={page.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm hover:bg-base-200"
                  >
                    <ToolCheckbox
                      size="xs"
                      checked={linkedPageIds.includes(page.id)}
                      onChange={() => toggleLink(page.id)}
                    />
                    <DocIcon value={page.icon} size={16} />
                    <span className="truncate">{page.title}</span>
                  </label>
                ))
              )}
            </div>
          </FieldGroup>
        )}

        {canSession && (
          <div className="flex flex-wrap items-center gap-3 rounded-tl-xl rounded-br-xl border border-primary/25 bg-primary/5 p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-content">
              <Timer size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                Sessão de {event.type === "competicao" ? "competição" : "treino"}
              </span>
              <span className="block text-xs text-base-content/60">
                Presença, escala e execuções registradas juntas.
              </span>
            </span>
            <div className="flex gap-1.5">
              <ToolButton
                type="button"
                variant="ghost"
                disabled={isPending}
                onClick={() => openSession(false)}
              >
                Planejar
              </ToolButton>
              <ToolButton
                type="button"
                className="border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1"
                disabled={isPending}
                onClick={() => openSession(true)}
              >
                <Play size={13} /> Iniciar
              </ToolButton>
            </div>
            {sessionError && <p className="w-full text-xs text-error">{sessionError}</p>}
          </div>
        )}

        {error && <DialogNote tone="error">{error}</DialogNote>}
      </FormDialog>
    </>
  );
}
