"use server";

import { sanitizeDocIcon } from "@/features/stagebook/lib/doc-icon";
import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarCategories, calendarEvents, calendarEventDocuments, calendarEventTags, documents, teamMembers, type CalendarEventRow } from "@/db/schema";
import { cleanEventRecurrence, occurrencesBefore, occurrencesBetween, shiftWeekdays, type EventRecurrence } from "./lib/recurrence";
import { DEFAULT_MINUTES, eventsBetween } from "./lib/events.server";
import { toCalendarIcs } from "./lib/ics";
import { EVENT_STATUS, EVENT_TYPES } from "./lib/constants";
import { DAY_MS, addDays, dayKey, daysBetween, floatingDay, fromField } from "@/lib/day";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { resolveStagebookScope, scopeOwnership } from "@/features/stagebook/lib/scope";
import { scopeWhere, assertSameScope, requireCapability } from "@/features/stagebook/lib/permissions";
import {
  ValidationError,
  cleanText,
  optionalText,
  requireDate,
  requireUuid,
  requireUuidList,
} from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";

const PATH = "/dashboard/calendar";

/** O que uma mudança num evento que se repete alcança. */
type SeriesScope = "one" | "following" | "all";
type SeriesTarget = {
  /** Início da ocorrência aberta (ISO). Sem isto, a mudança vale para a série como foi enviada. */
  occurrence?: string;
  scope?: SeriesScope;
};

type EventInput = {
  title: string;
  description?: string;
  startAt: string;
  endAt?: string | null;
  allDay?: boolean;
  type?: string;
  status?: string;
  color?: string | null;
  icon?: string | null;
  location?: string | null;
  /** Engrena: repetição, lembrete (minutos antes) e categoria personalizada. */
  recurrence?: unknown;
  reminderMinutes?: number | null;
  categoryId?: string | null;
};

async function normalizeEngrenaFields(scope: StagebookScope, input: EventInput) {
  const out: { recurrence?: ReturnType<typeof cleanEventRecurrence>; reminderMinutes?: number | null; categoryId?: string | null } = {};
  if ("recurrence" in input) out.recurrence = input.recurrence ? cleanEventRecurrence(input.recurrence) : null;
  if ("reminderMinutes" in input) {
    const n = input.reminderMinutes;
    if (n === null || n === undefined) out.reminderMinutes = null;
    else if (!Number.isInteger(n) || n < 0 || n > 30 * 24 * 60) throw new ValidationError("Lembrete inválido.");
    else out.reminderMinutes = n;
  }
  if ("categoryId" in input) {
    if (!input.categoryId) out.categoryId = null;
    else {
      const [cat] = await db
        .select({ id: calendarCategories.id })
        .from(calendarCategories)
        .where(and(eq(calendarCategories.id, requireUuid(input.categoryId, "categoria")), scopeWhere(scope, { userId: calendarCategories.userId, teamId: calendarCategories.teamId })))
        .limit(1);
      if (!cat) throw new ValidationError("Categoria inválida.");
      out.categoryId = cat.id;
    }
  }
  return out;
}

/** Data do formulário: sem fuso escrito é horário de Brasília; de dia inteiro, só a data. */
const when = (value: string | null | undefined, allDay: boolean, label: string) => (value ? requireDate(fromField(String(value), allDay), label) : null);

function normalizeEventInput(input: EventInput) {
  const allDay = Boolean(input.allDay);
  const startAt = requireDate(when(input.startAt, allDay, "data de início"), "data de início");
  const endAt = when(input.endAt, allDay, "data de fim");
  if (endAt && endAt < startAt) {
    throw new ValidationError("A data de fim não pode ser anterior à data de início.");
  }

  return {
    title: cleanText(input.title, { fallback: "Novo evento", maxLength: 200 }),
    description: optionalText(input.description, 2000),
    startAt,
    endAt,
    allDay,
    type: EVENT_TYPES.some((t) => t.value === input.type) ? input.type! : "evento",
    status: EVENT_STATUS.some((s) => s.value === input.status) ? input.status! : "confirmado",
    color: optionalText(input.color, 20),
    icon: sanitizeDocIcon(input.icon ?? null),
    location: optionalText(input.location, 200),
  };
}

const eventScope = (scope: StagebookScope) => scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId });

async function requireEvent(scope: StagebookScope, id: string): Promise<CalendarEventRow> {
  const [row] = await db.select().from(calendarEvents).where(and(eq(calendarEvents.id, requireUuid(id, "evento")), eventScope(scope))).limit(1);
  if (!row) throw new ValidationError("Evento não encontrado neste espaço.");
  return row;
}

/** Eventos do espaço ativo e das outras equipes escolhidas em que a pessoa está. */
export async function listEventsInRange(rangeStart: Date, rangeEnd: Date, additionalTeamIds: string[] = []) {
  const scope = await resolveStagebookScope();
  const from = requireDate(rangeStart, "data inicial");
  const to = requireDate(rangeEnd, "data final");
  // Eventos que se repetem são abertos um a um: um intervalo de séculos travaria o servidor.
  if (to.getTime() - from.getTime() > 400 * 86_400_000) throw new ValidationError("Escolha um período de até um ano.");
  const teamIds = requireUuidList(additionalTeamIds, "equipe", 100);
  const validAdditionalTeamIds = teamIds.length
    ? (
        await db
          .select({ teamId: teamMembers.teamId })
          .from(teamMembers)
          .where(and(eq(teamMembers.userId, scope.userId), inArray(teamMembers.teamId, teamIds)))
      ).map((membership) => membership.teamId)
    : [];
  const teamScope = validAdditionalTeamIds.length ? and(isNull(calendarEvents.userId), inArray(calendarEvents.teamId, validAdditionalTeamIds)) : undefined;
  return eventsBetween(teamScope ? or(eventScope(scope), teamScope) : eventScope(scope), from, to);
}

export async function getEventWithDocuments(id: string) {
  requireUuid(id, "evento");
  const scope = await resolveStagebookScope();
  const [event] = await db
    .select()
    .from(calendarEvents)
    .where(
      and(eq(calendarEvents.id, id), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))
    )
    .limit(1);
  if (!event) return null;

  const linkedDocuments = await db
    .select({ id: documents.id, title: documents.title, icon: documents.icon })
    .from(calendarEventDocuments)
    .innerJoin(documents, eq(documents.id, calendarEventDocuments.documentId))
    .where(and(eq(calendarEventDocuments.eventId, id), isNull(documents.deletedAt)));

  return { ...event, documents: linkedDocuments };
}

export async function createEvent(input: EventInput) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const eventData = { ...normalizeEventInput(input), ...(await normalizeEngrenaFields(scope, input)) };

    const [created] = await db
      .insert(calendarEvents)
      .values({
        ...scopeOwnership(scope),
        ...eventData,
        createdBy: scope.userId,
      })
      .returning({ id: calendarEvents.id });

    revalidatePath(PATH, "layout");
    return created;
  });
}

type Changes = Partial<Omit<CalendarEventRow, "id" | "userId" | "teamId" | "createdBy" | "createdAt" | "recurrence">> & { startAt: Date; endAt: Date | null; allDay: boolean; recurrence?: EventRecurrence | null };

const dayOf = (at: Date, allDay: boolean) => (allDay ? floatingDay(at) : dayKey(at));

/** A ocorrência aberta, conferida: um dia que não é da série não vira exceção. */
function requireOccurrence(row: CalendarEventRow, rule: EventRecurrence, iso: string): Date {
  const at = requireDate(iso, "ocorrência");
  if (!occurrencesBetween(row.startAt, rule, at, at, row.allDay).length) throw new ValidationError("Este dia não faz mais parte da série. Atualize o calendário.");
  return at;
}

/** Copia o evento com as mudanças. Leva tags, meta e páginas; o vínculo com o NECTA fica no original. */
async function branchEvent(scope: StagebookScope, row: CalendarEventRow, changes: Changes, recurrence: EventRecurrence | null): Promise<string> {
  const { id: from, createdAt: _c, updatedAt: _u, nectaSlug: _s, nectaSnapshot: _n, nectaNotified: _k, ...rest } = row;
  const [created] = await db.insert(calendarEvents).values({ ...rest, ...changes, recurrence, createdBy: scope.userId, updatedBy: null }).returning({ id: calendarEvents.id });
  const [tagRows, docRows] = await Promise.all([
    db.select({ tagId: calendarEventTags.tagId }).from(calendarEventTags).where(eq(calendarEventTags.eventId, from)),
    db.select({ documentId: calendarEventDocuments.documentId }).from(calendarEventDocuments).where(eq(calendarEventDocuments.eventId, from)),
  ]);
  if (tagRows.length) await db.insert(calendarEventTags).values(tagRows.map((t) => ({ ...t, eventId: created.id })));
  if (docRows.length) await db.insert(calendarEventDocuments).values(docRows.map((d) => ({ ...d, eventId: created.id })));
  return created.id;
}

const setRecurrence = (scope: StagebookScope, id: string, recurrence: EventRecurrence) =>
  db.update(calendarEvents).set({ recurrence, updatedBy: scope.userId, updatedAt: new Date() }).where(eq(calendarEvents.id, id));

const without = (rule: EventRecurrence, day: string): EventRecurrence => ({ ...rule, except: [...new Set([...(rule.except ?? []), day])].sort() });
/** A série acaba na véspera de `day`. */
const endBefore = (rule: EventRecurrence, day: string): EventRecurrence => ({ ...rule, count: null, until: addDays(day, -1) });

/** Grava a mudança no alcance pedido e devolve o id do evento que ficou com ela. */
async function saveChanges(scope: StagebookScope, row: CalendarEventRow, changes: Changes, target: SeriesTarget): Promise<string> {
  const rule = cleanEventRecurrence(row.recurrence);
  const occurrence = rule && target.occurrence ? requireOccurrence(row, rule, target.occurrence) : null;
  const day = occurrence && dayOf(occurrence, row.allDay);
  const isFirst = occurrence?.getTime() === row.startAt.getTime();

  if (rule && occurrence && day && target.scope === "one") {
    // Primeiro a cópia: se algo falhar no meio, sobra um evento a mais, nunca um treino a menos.
    const id = await branchEvent(scope, row, changes, null);
    await setRecurrence(scope, row.id, without(rule, day));
    return id;
  }

  const next = changes.recurrence === undefined ? rule : changes.recurrence;
  const toDay = dayOf(changes.startAt, changes.allDay);

  if (rule && occurrence && day && target.scope === "following" && !isFirst) {
    const moved = shiftWeekdays(next, day, toDay);
    // "10 vezes" partida na quarta vira 3 + 7.
    const rest = moved?.count && moved.count === rule.count ? Math.max(1, moved.count - occurrencesBefore(row.startAt, rule, day, row.allDay)) : moved?.count;
    const except = (rule.except ?? []).filter((d) => d > day).map((d) => addDays(d, daysBetween(day, toDay)));
    const id = await branchEvent(scope, row, changes, moved && { ...moved, count: rest, except });
    await setRecurrence(scope, row.id, endBefore(rule, day));
    return id;
  }

  let { startAt, endAt } = changes;
  let recurrence: EventRecurrence | null = next && { ...next, except: rule?.except ?? next.except };
  if (occurrence && day) {
    // Mudou a ocorrência de março para as 20h: a série inteira passa para as 20h, a partir de onde ela começou.
    const length = endAt ? endAt.getTime() - startAt.getTime() : null;
    const shiftedDays = daysBetween(day, toDay);
    const firstDay = addDays(dayOf(row.startAt, row.allDay), shiftedDays);
    startAt = new Date(startAt.getTime() + daysBetween(toDay, firstDay) * DAY_MS);
    endAt = length === null ? null : new Date(startAt.getTime() + length);
    recurrence = shiftWeekdays(recurrence, day, toDay);
    if (recurrence?.except?.length && shiftedDays) recurrence = { ...recurrence, except: recurrence.except.map((d) => addDays(d, shiftedDays)) };
  }
  await db
    .update(calendarEvents)
    .set({ ...changes, startAt, endAt, recurrence, updatedBy: scope.userId, updatedAt: new Date() })
    .where(and(eq(calendarEvents.id, row.id), eventScope(scope)));
  return row.id;
}

export async function updateEvent(id: string, input: EventInput, target: SeriesTarget = {}): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const row = await requireEvent(scope, id);
    const { icon, status, color, ...rest } = normalizeEventInput(input);
    // O que não veio no formulário continua como está.
    const changes = {
      ...rest,
      ...("icon" in input && { icon }),
      ...("status" in input && { status }),
      ...("color" in input && { color }),
      ...(await normalizeEngrenaFields(scope, input)),
    };
    const saved = await saveChanges(scope, row, changes, target);
    revalidatePath(PATH, "layout");
    return { id: saved };
  });
}

/** Muda só a data (arrastar na grade). A duração continua a mesma. */
export async function moveEvent(id: string, startAt: string, target: SeriesTarget & { allDay?: boolean } = {}): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const row = await requireEvent(scope, id);
    const allDay = target.allDay ?? row.allDay;
    const start = requireDate(when(startAt, allDay, "data"), "data");
    // Trocou entre dia inteiro e hora marcada: a duração antiga não serve.
    const length = allDay === row.allDay && row.endAt ? row.endAt.getTime() - row.startAt.getTime() : null;
    const saved = await saveChanges(scope, row, { startAt: start, endAt: length === null ? null : new Date(start.getTime() + length), allDay }, target);
    revalidatePath(PATH, "layout");
    return { id: saved };
  });
}

export async function deleteEvent(id: string, target: SeriesTarget = {}) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const row = await requireEvent(scope, id);
    const rule = cleanEventRecurrence(row.recurrence);
    if (rule && target.occurrence && target.scope !== "all") {
      const occurrence = requireOccurrence(row, rule, target.occurrence);
      const day = dayOf(occurrence, row.allDay);
      const next = target.scope === "following" ? endBefore(rule, day) : without(rule, day);
      const left = occurrencesBetween(row.startAt, next, row.startAt, new Date(row.startAt.getTime() + 3 * 366 * DAY_MS), row.allDay).length;
      if (left) {
        await setRecurrence(scope, id, next);
        revalidatePath(PATH, "layout");
        return;
      }
    }
    await db.delete(calendarEvents).where(and(eq(calendarEvents.id, id), eventScope(scope)));
    revalidatePath(PATH, "layout");
  });
}

export type Conflict = { id: string; title: string; startAt: string; endAt: string | null; personal: boolean };

/** O que já está marcado no mesmo horário, neste espaço e no pessoal de quem pergunta. */
export async function findConflicts(input: { startAt: string; endAt?: string | null; ignoreId?: string }): Promise<ActionResult<Conflict[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const start = requireDate(when(input.startAt, false, "data de início"), "data de início");
    const end = when(input.endAt, false, "data de fim") ?? new Date(start.getTime() + DEFAULT_MINUTES * 60_000);
    if (end <= start || end.getTime() - start.getTime() > 31 * DAY_MS) return [];
    const personal = and(eq(calendarEvents.userId, scope.userId), isNull(calendarEvents.teamId));
    const found = await eventsBetween(or(eventScope(scope), personal), new Date(start.getTime() - DAY_MS), end, eq(calendarEvents.allDay, false));
    return found
      .filter((e) => e.id !== input.ignoreId && e.status !== "cancelado" && e.startAt < end && (e.endAt ?? new Date(e.startAt.getTime() + DEFAULT_MINUTES * 60_000)) > start)
      .slice(0, 5)
      .map((e) => ({ id: e.id, title: e.title, startAt: e.startAt.toISOString(), endAt: e.endAt?.toISOString() ?? null, personal: scope.type === "team" && !e.teamId }));
  });
}

/** Calendário do espaço em .ics, para levar ao Google Agenda, Outlook ou Apple. */
export async function exportCalendar(): Promise<ActionResult<string>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const year = new Date(Date.now() - 366 * DAY_MS);
    const rows = await db
      .select()
      .from(calendarEvents)
      .where(and(eventScope(scope), or(gte(calendarEvents.startAt, year), gte(calendarEvents.endAt, year), isNotNull(calendarEvents.recurrence))))
      .orderBy(calendarEvents.startAt)
      .limit(2000);
    return toCalendarIcs(rows);
  });
}

/** Lista Pages do scope atual, para o seletor de "anexar página ao evento". */
export async function listPagesForLinking() {
  const scope = await resolveStagebookScope();
  return db
    .select({ id: documents.id, title: documents.title, icon: documents.icon })
    .from(documents)
    .where(and(scopeWhere(scope, { userId: documents.userId, teamId: documents.teamId }), isNull(documents.deletedAt)))
    .orderBy(documents.title);
}

export async function linkDocumentToEvent(eventId: string, documentId: string) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireUuid(eventId, "evento");
    requireUuid(documentId, "página");

    const [event] = await db
      .select({ userId: calendarEvents.userId, teamId: calendarEvents.teamId })
      .from(calendarEvents)
      .where(
        and(eq(calendarEvents.id, eventId), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))
      )
      .limit(1);
    if (!event) throw new ValidationError("Evento não encontrado.");

    const [page] = await db
      .select({ userId: documents.userId, teamId: documents.teamId })
      .from(documents)
      .where(and(eq(documents.id, documentId), isNull(documents.deletedAt)))
      .limit(1);
    if (!page) throw new ValidationError("Página não encontrada.");

    assertSameScope(event, page);

    await db
      .insert(calendarEventDocuments)
      .values({ eventId, documentId })
      .onConflictDoNothing();

    revalidatePath(PATH, "layout");
  });
}

export async function unlinkDocumentFromEvent(eventId: string, documentId: string) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const [event] = await db
      .select({ id: calendarEvents.id })
      .from(calendarEvents)
      .where(
        and(eq(calendarEvents.id, eventId), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))
      )
      .limit(1);
    if (!event) throw new ValidationError("Evento não encontrado.");

    await db
      .delete(calendarEventDocuments)
      .where(and(eq(calendarEventDocuments.eventId, eventId), eq(calendarEventDocuments.documentId, documentId)));
    revalidatePath(PATH, "layout");
  });
}
