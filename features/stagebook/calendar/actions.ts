"use server";

import { sanitizeDocIcon } from "@/features/stagebook/lib/doc-icon";
import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarCategories, calendarEvents, calendarEventDocuments, documents, teamMembers } from "@/db/schema";
import { isNotNull } from "drizzle-orm";
import { cleanEventRecurrence, occurrencesBetween } from "./lib/recurrence";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { resolveStagebookScope, scopeOwnership } from "@/features/stagebook/lib/scope";
import { scopeWhere, assertSameScope } from "@/features/stagebook/lib/permissions";
import {
  ValidationError,
  cleanText,
  optionalText,
  requireDate,
  optionalDate,
  requireUuid,
  requireUuidList,
} from "@/features/stagebook/lib/validation";
import { runAction } from "@/lib/action-result";

const PATH = "/dashboard/calendar";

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

function normalizeEventInput(input: EventInput) {
  const startAt = requireDate(input.startAt, "data de início");
  const endAt = optionalDate(input.endAt);
  if (endAt && endAt < startAt) {
    throw new ValidationError("A data de fim não pode ser anterior à data de início.");
  }

  return {
    title: cleanText(input.title, { fallback: "Novo evento", maxLength: 200 }),
    description: optionalText(input.description, 2000),
    startAt,
    endAt,
    allDay: Boolean(input.allDay),
    type: input.type || "evento",
    status: input.status || "confirmado",
    color: optionalText(input.color, 20),
    icon: sanitizeDocIcon(input.icon ?? null),
    location: optionalText(input.location, 200),
  };
}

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
  const baseScope = scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId });
  const teamScope =
    validAdditionalTeamIds.length > 0
      ? and(isNull(calendarEvents.userId), inArray(calendarEvents.teamId, validAdditionalTeamIds))
      : null;

  const ownerScope = teamScope ? or(baseScope, teamScope) : baseScope;
  const [single, series] = await Promise.all([
    db
      .select()
      .from(calendarEvents)
      .where(
        and(
          ownerScope,
          isNull(calendarEvents.recurrence),
          lte(calendarEvents.startAt, rangeEnd),
          or(isNull(calendarEvents.endAt), gte(calendarEvents.endAt, rangeStart))
        )
      )
      .orderBy(calendarEvents.startAt),
    db
      .select()
      .from(calendarEvents)
      .where(and(ownerScope, isNotNull(calendarEvents.recurrence), lte(calendarEvents.startAt, rangeEnd))),
  ]);

  // Séries: uma ocorrência por data no intervalo, com a mesma duração.
  const expanded = series.flatMap((event) => {
    const rule = cleanEventRecurrence(event.recurrence);
    if (!rule) return [{ ...event, seriesStartAt: event.startAt, seriesEndAt: event.endAt, occurrence: false }];
    const duration = event.endAt ? event.endAt.getTime() - event.startAt.getTime() : 0;
    const from = new Date(rangeStart.getTime() - duration);
    return occurrencesBetween(event.startAt, rule, from, rangeEnd).map((start) => ({
      ...event,
      startAt: start,
      endAt: event.endAt ? new Date(start.getTime() + duration) : null,
      seriesStartAt: event.startAt,
      seriesEndAt: event.endAt,
      occurrence: start.getTime() !== event.startAt.getTime(),
    }));
  });

  return [...single.map((e) => ({ ...e, seriesStartAt: e.startAt, seriesEndAt: e.endAt, occurrence: false })), ...expanded].sort(
    (a, b) => a.startAt.getTime() - b.startAt.getTime(),
  );
}

export async function getEventWithDocuments(id: string) {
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

export async function updateEvent(
  id: string,
  input: EventInput
) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const { icon, ...rest } = normalizeEventInput(input);
    // Sem `icon` no payload, o ícone salvo continua como está.
    const eventData = { ...("icon" in input ? { ...rest, icon } : rest), ...(await normalizeEngrenaFields(scope, input)) };

    await db
      .update(calendarEvents)
      .set({
        ...eventData,
        updatedBy: scope.userId,
        updatedAt: new Date(),
      })
      .where(
        and(eq(calendarEvents.id, id), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))
      );

    revalidatePath(PATH, "layout");
  });
}

export async function deleteEvent(id: string) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await db
      .delete(calendarEvents)
      .where(
        and(eq(calendarEvents.id, id), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))
      );
    revalidatePath(PATH, "layout");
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
