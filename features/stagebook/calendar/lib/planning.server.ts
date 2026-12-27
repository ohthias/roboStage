import "server-only";

import { and, eq, gte, isNotNull, isNull, lte } from "drizzle-orm";
import { db } from "@/db/client";
import {
  boardCards,
  boards,
  calendarCategories,
  calendarEvents,
  calendarRemindersSent,
  engrenaCycles,
  exams,
  milestones,
  teamMembers,
} from "@/db/schema";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { roleCan } from "@/features/stagebook/lib/team-permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { cleanEventRecurrence, occurrencesBetween } from "./recurrence";

/** Prazo vindo de outra ferramenta (não é um evento: não se edita no calendário). */
export type Deadline = { id: string; kind: "card" | "milestone" | "cycle" | "exam"; title: string; at: string; href: string; context: string | null };

/**
 * Prazos de tarefas, metas e ciclos no intervalo — o calendário mostra o
 * planejamento integrado sem ninguém cadastrar de novo o que já existe.
 */
export async function deadlinesInRange(scope: StagebookScope, from: Date, to: Date): Promise<Deadline[]> {
  const fromDay = from.toISOString().slice(0, 10);
  const toDay = to.toISOString().slice(0, 10);
  const [cards, goals, cycles, tests] = await Promise.all([
    db
      .select({ id: boardCards.id, title: boardCards.title, at: boardCards.dueAt, boardId: boards.id, boardName: boards.name })
      .from(boardCards)
      .innerJoin(boards, eq(boards.id, boardCards.boardId))
      .where(and(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }), isNull(boardCards.completedAt), gte(boardCards.dueAt, from), lte(boardCards.dueAt, to)))
      .limit(200),
    db
      .select({ id: milestones.id, title: milestones.name, at: milestones.dueAt })
      .from(milestones)
      .where(and(scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId }), isNull(milestones.completedAt), gte(milestones.dueAt, from), lte(milestones.dueAt, to)))
      .limit(100),
    db
      .select({ id: engrenaCycles.id, title: engrenaCycles.name, ends: engrenaCycles.endsOn })
      .from(engrenaCycles)
      .where(and(scopeWhere(scope, { userId: engrenaCycles.userId, teamId: engrenaCycles.teamId }), gte(engrenaCycles.endsOn, fromDay), lte(engrenaCycles.endsOn, toDay)))
      .limit(50),
    db
      .select({ id: exams.id, title: exams.title, at: exams.closesAt })
      .from(exams)
      .where(and(scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId }), eq(exams.status, "open"), gte(exams.closesAt, from), lte(exams.closesAt, to)))
      .limit(50),
  ]);
  const manages = scope.type === "personal" || roleCan(scope.role, "exam.manage");
  return [
    ...cards.map((c) => ({ id: c.id, kind: "card" as const, title: c.title, at: c.at!.toISOString(), href: `/dashboard/kanban/${c.boardId}`, context: `Tarefa · ${c.boardName}` })),
    ...goals.map((g) => ({ id: g.id, kind: "milestone" as const, title: g.title, at: g.at!.toISOString(), href: "/dashboard/labels", context: "Prazo da meta" })),
    ...cycles.map((c) => ({ id: c.id, kind: "cycle" as const, title: c.title, at: `${c.ends}T12:00:00.000Z`, href: `/dashboard/engrena/ciclos/${c.id}`, context: "Fim do ciclo" })),
    ...tests.map((e) => ({ id: e.id, kind: "exam" as const, title: e.title, at: e.at!.toISOString(), href: manages ? `/dashboard/ensino/provas/${e.id}` : `/dashboard/minhas-provas/${e.id}`, context: "Prova encerra" })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

export async function categoriesOf(scope: StagebookScope) {
  return db
    .select({ id: calendarCategories.id, name: calendarCategories.name, color: calendarCategories.color })
    .from(calendarCategories)
    .where(scopeWhere(scope, { userId: calendarCategories.userId, teamId: calendarCategories.teamId }))
    .orderBy(calendarCategories.name);
}

/**
 * Entrega os lembretes vencidos do espaço (no próprio carregamento do
 * painel, sem tarefa agendada). Cada ocorrência gera no máximo um aviso por
 * pessoa (tabela calendar_reminders_sent). Pessoal: o dono; equipe: os membros.
 */
export async function deliverDueReminders(scope: StagebookScope, now = new Date()) {
  const horizon = new Date(now.getTime() + 31 * 86_400_000);
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(and(scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }), isNotNull(calendarEvents.reminderMinutes), lte(calendarEvents.startAt, horizon)))
    .limit(200);
  if (!rows.length) return 0;
  const people =
    scope.type === "team"
      ? (await db.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, scope.teamId))).map((m) => m.id)
      : [scope.userId];
  let sent = 0;
  for (const event of rows) {
    const lead = (event.reminderMinutes ?? 0) * 60_000;
    const rule = cleanEventRecurrence(event.recurrence);
    // Ocorrências que começam entre agora e agora + antecedência (o aviso já "venceu").
    const starts = rule ? occurrencesBetween(event.startAt, rule, now, new Date(now.getTime() + lead)) : event.startAt >= now && event.startAt.getTime() - lead <= now.getTime() ? [event.startAt] : [];
    for (const start of starts) {
      const inserted = await db
        .insert(calendarRemindersSent)
        .values(people.map((userId) => ({ eventId: event.id, userId, occurrenceAt: start })))
        .onConflictDoNothing()
        .returning({ userId: calendarRemindersSent.userId });
      if (!inserted.length) continue;
      const when = start.toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "short", hour: event.allDay ? undefined : "2-digit", minute: event.allDay ? undefined : "2-digit" });
      await notifyUsers(
        inserted.map((r) => r.userId),
        { type: "event.reminder", title: `Lembrete: ${event.title}`, message: `${when}${event.location ? ` · ${event.location}` : ""}`, data: { href: `/dashboard/calendar?month=${start.toISOString().slice(0, 7)}`, eventId: event.id } },
      );
      sent += inserted.length;
    }
  }
  return sent;
}
