"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarEvents, teamMembers, teams } from "@/db/schema";
import { SITE_URL } from "@/features/leagues/shared/lib/site";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { requireAuthenticatedUser, requireStagebookAccess, resolveStagebookScope, scopeOwnership } from "@/features/stagebook/lib/scope";
import { ValidationError, optionalUuid, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction } from "@/lib/action-result";
import { placeLabel, snapshotOf, toInstants, type NectaEvent } from "./lib/event-core";
import { pendingChange } from "./lib/calendar.server";
import { getEvent, getEvents } from "./lib/events.server";

const PATH = "/dashboard/calendar";

/** Campos do compromisso que vêm do evento. */
function fromNecta(e: NectaEvent) {
  return { ...toInstants(e), allDay: e.allDay, status: e.status === "confirmado" ? "confirmado" : e.status === "cancelado" ? "cancelado" : "tentativo", location: placeLabel(e)?.slice(0, 200) ?? null, nectaSnapshot: snapshotOf(e) };
}

/** Onde dá para adicionar: espaço pessoal e equipes. */
export async function listCalendarSpaces() {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    return db.select({ id: teams.id, name: teams.name }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).where(eq(teamMembers.userId, userId)).orderBy(teams.name);
  });
}

/** Cria o compromisso com vínculo ao evento. Repetir não duplica: o banco garante um por espaço. */
export async function addNectaEvent(slug: string, teamId: string | null) {
  return runAction(async () => {
    const scope = await requireStagebookAccess(optionalUuid(teamId, "equipe"));
    requireCapability(scope, "tool.create");
    const e = typeof slug === "string" ? await getEvent(slug) : null;
    if (!e) throw new ValidationError("Este evento não está mais no calendário.");
    if (e.status === "cancelado") throw new ValidationError("Este evento foi cancelado.");
    const [created] = await db
      .insert(calendarEvents)
      .values({
        ...scopeOwnership(scope),
        ...fromNecta(e),
        title: e.title.slice(0, 200),
        description: [e.description, e.url ? `Página oficial: ${e.url}` : null, `NECTA: ${SITE_URL}/news/${encodeURIComponent(e.slug)}`].filter(Boolean).join("\n").slice(0, 2000),
        type: e.type === "inscricao" || e.type === "prazo" ? "deadline" : e.type === "festival" || e.type === "outro" ? "evento" : "competicao",
        nectaSlug: e.slug,
        createdBy: scope.userId,
      })
      .onConflictDoNothing()
      .returning({ id: calendarEvents.id });
    revalidatePath(PATH, "layout");
    return { added: !!created, month: e.start.slice(0, 7) };
  });
}

async function linked(id: string) {
  const scope = await resolveStagebookScope();
  const [row] = await db
    .select()
    .from(calendarEvents)
    .where(and(eq(calendarEvents.id, requireUuid(id, "evento")), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId })))
    .limit(1);
  if (!row?.nectaSlug) return null;
  const { state, events } = await getEvents();
  // Sem o NECTA não dá para dizer que mudou.
  if (state !== "ok") return { row, scope, change: null };
  return { row, scope, change: pendingChange(row, events.find((e) => e.slug === row.nectaSlug) ?? null) };
}

/** Vínculo e mudança pendente de um compromisso. `null` quando ele não veio do NECTA. */
export async function getNectaChange(id: string) {
  return runAction(async () => {
    const found = await linked(id);
    return found ? { slug: found.row.nectaSlug!, changes: found.change?.changes ?? [], canUpdate: !!found.change?.event } : null;
  });
}

/** A pessoa decide: `true` copia a data nova; `false` mantém como está e para de avisar desta mudança. */
export async function resolveNectaChange(id: string, accept: boolean) {
  return runAction(async () => {
    const found = await linked(id);
    if (!found?.change) return;
    const { event } = found.change;
    if (accept && !event) throw new ValidationError("O evento saiu do NECTA. Ajuste o compromisso à mão.");
    await db
      .update(calendarEvents)
      .set({
        ...(event ? (accept ? fromNecta(event) : { nectaSnapshot: snapshotOf(event) }) : { nectaSlug: null, nectaSnapshot: null }),
        nectaNotified: null,
        updatedBy: found.scope.userId,
        updatedAt: new Date(),
      })
      .where(eq(calendarEvents.id, found.row.id));
    revalidatePath(PATH, "layout");
  });
}
