import "server-only";

import { and, eq, gte, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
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
import { tagsForResources } from "@/features/stagebook/lib/labels-core";
import { resolveLabelColor } from "@/features/stagebook/lib/label-colors";
import { BRASILIA_OFFSET, dayKey, dueDay, floatingDay, formatDay, formatTime } from "@/lib/day";
import { cleanEventRecurrence, occurrencesBetween } from "./recurrence";

/** Prazo vindo de outra ferramenta (não é um evento: não se edita no calendário). `at` é o dia (AAAA-MM-DD). */
export type Deadline = { id: string; kind: "card" | "milestone" | "cycle" | "exam"; title: string; at: string; href: string; context: string | null; color?: string | null; tagIds?: string[]; milestoneId?: string | null };

/**
 * Prazos de tarefas, metas e ciclos no intervalo — o calendário mostra o
 * planejamento integrado sem ninguém cadastrar de novo o que já existe.
 */
export async function deadlinesInRange(scope: StagebookScope, from: Date, to: Date): Promise<Deadline[]> {
  const fromDay = dayKey(from);
  const toDay = dayKey(to);
  const [cards, goals, cycles, tests] = await Promise.all([
    db
      .select({ id: boardCards.id, title: boardCards.title, at: boardCards.dueAt, boardId: boards.id, boardName: boards.name, milestoneId: boardCards.milestoneId })
      .from(boardCards)
      .innerJoin(boards, eq(boards.id, boardCards.boardId))
      .where(and(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }), isNull(boardCards.completedAt), gte(boardCards.dueAt, from), lte(boardCards.dueAt, to)))
      .limit(200),
    db
      .select({ id: milestones.id, title: milestones.name, at: milestones.dueAt, color: milestones.color })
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
  const cardTags = await tagsForResources("kanban-card", cards.map((c) => c.id));
  return [
    ...goals.map((g) => ({ id: g.id, kind: "milestone" as const, title: g.title, at: dueDay(g.at!), href: `/dashboard/labels/meta/${g.id}`, context: "Prazo da meta", color: resolveLabelColor(g.color, g.title), milestoneId: g.id })),
    ...cards.map((c) => ({ id: c.id, kind: "card" as const, title: c.title, at: dueDay(c.at!), href: `/dashboard/kanban/${c.boardId}`, context: `Tarefa em ${c.boardName}`, tagIds: (cardTags.get(c.id) ?? []).map((t) => t.id), milestoneId: c.milestoneId })),
    ...cycles.map((c) => ({ id: c.id, kind: "cycle" as const, title: c.title, at: c.ends, href: `/dashboard/engrena/ciclos/${c.id}`, context: "Fim do ciclo" })),
    // Prova tem hora para encerrar: o dia é o de Brasília.
    ...tests.map((e) => ({ id: e.id, kind: "exam" as const, title: e.title, at: dayKey(e.at!), href: manages ? `/dashboard/ensino/provas/${e.id}` : `/dashboard/minhas-provas/${e.id}`, context: `Prova encerra às ${formatTime(e.at!)}` })),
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
    .where(
      and(
        scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }),
        isNotNull(calendarEvents.reminderMinutes),
        ne(calendarEvents.status, "cancelado"),
        lte(calendarEvents.startAt, horizon),
        // Evento que já passou não volta a avisar; sem este corte, os antigos ocupavam o limite.
        or(isNotNull(calendarEvents.recurrence), gte(calendarEvents.startAt, new Date(now.getTime() - 86_400_000))),
      ),
    )
    .orderBy(calendarEvents.startAt)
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
    // O dia inteiro começa à meia-noite de Brasília; no banco ele é só a data (meia-noite UTC).
    const shift = event.allDay && event.startAt.getTime() % 86_400_000 === 0 ? BRASILIA_OFFSET : 0;
    const [lo, hi] = [new Date(now.getTime() - shift), new Date(now.getTime() + lead - shift)];
    // Ocorrências que começam entre agora e agora + antecedência (o aviso já "venceu").
    const starts = rule ? occurrencesBetween(event.startAt, rule, lo, hi, event.allDay) : event.startAt >= lo && event.startAt <= hi ? [event.startAt] : [];
    for (const start of starts) {
      const inserted = await db
        .insert(calendarRemindersSent)
        .values(people.map((userId) => ({ eventId: event.id, userId, occurrenceAt: start })))
        .onConflictDoNothing()
        .returning({ userId: calendarRemindersSent.userId });
      if (!inserted.length) continue;
      const day = event.allDay ? floatingDay(start) : dayKey(start);
      const when = `${formatDay(day, { weekday: "short", day: "2-digit", month: "short" })}${event.allDay ? "" : ` às ${formatTime(start)}`}`;
      await notifyUsers(
        inserted.map((r) => r.userId),
        { type: "event.reminder", title: `Lembrete: ${event.title}`, message: `${when}${event.location ? `, ${event.location}` : ""}`, data: { href: `/dashboard/calendar?month=${start.toISOString().slice(0, 7)}`, eventId: event.id } },
      );
      sent += inserted.length;
    }
  }
  return sent;
}
