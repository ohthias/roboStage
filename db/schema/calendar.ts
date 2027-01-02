import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  index,
  foreignKey,
  check,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { teams } from "./teams";
import { documents } from "./notebook";
import { milestones } from "./milestones";

const ownershipCheck = (userIdCol: any, teamIdCol: any) =>
  check(
    "ownership_xor",
    sql`(${userIdCol} is not null and ${teamIdCol} is null) or (${userIdCol} is null and ${teamIdCol} is not null)`
  );

/**
 * Eventos do Calendar (seção 17). `type` e `status` são texto livre em vez de
 * enum de banco: a seção 18 pede explicitamente que novos tipos possam ser
 * adicionados depois sem quebrar nada — um pgEnum exigiria uma migration só
 * para acrescentar um valor. A aplicação valida os valores conhecidos
 * ("treino", "reuniao", "competicao", "deadline", "projeto", "evento",
 * "outro") em lib/stagebook, mas o banco não trava novos valores.
 */
export const calendarEvents = pgTable(
  "calendar_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    title: text("title").notNull(),
    description: text("description"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
    allDay: boolean("all_day").notNull().default(false),
    type: text("type").notNull().default("evento"),
    status: text("status").notNull().default("confirmado"),
    color: text("color"),
    // Ícone opcional, mesmo formato do ícone das páginas (features/stagebook/lib/doc-icon).
    icon: text("icon"),
    location: text("location"),
    // Milestone universal (opcional).
    milestoneId: uuid("milestone_id"),
    // Engrena · repetição, lembrete e categoria personalizada (opcionais).
    recurrence: jsonb("recurrence").$type<{
      freq: "daily" | "weekly" | "monthly";
      interval: number;
      until?: string | null;
      count?: number | null;
      byWeekday?: number[];
      /** Dias (AAAA-MM-DD) tirados da série. */
      except?: string[];
    } | null>(),
    reminderMinutes: integer("reminder_minutes"),
    categoryId: uuid("category_id"),
    /**
     * Evento do NECTA que virou compromisso: a publicação, como ela estava quando
     * a pessoa adicionou ou confirmou, e a última mudança já avisada.
     */
    nectaSlug: text("necta_slug"),
    nectaSnapshot: jsonb("necta_snapshot").$type<Record<string, unknown>>(),
    nectaNotified: text("necta_notified"),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userIdIdx: index("calendar_events_user_id_idx").on(table.userId),
    teamIdIdx: index("calendar_events_team_id_idx").on(table.teamId),
    nectaUserKey: uniqueIndex("calendar_events_necta_user_key").on(table.userId, table.nectaSlug),
    nectaTeamKey: uniqueIndex("calendar_events_necta_team_key").on(table.teamId, table.nectaSlug),
    startAtIdx: index("calendar_events_start_at_idx").on(table.startAt),
    userStartIdx: index("calendar_events_user_start_idx").on(
      table.userId,
      table.startAt
    ),
    teamStartIdx: index("calendar_events_team_start_idx").on(
      table.teamId,
      table.startAt
    ),
    milestoneIdIdx: index("calendar_events_milestone_id_idx").on(table.milestoneId),
    milestoneFk: foreignKey({
      columns: [table.milestoneId],
      foreignColumns: [milestones.id],
      name: "calendar_events_milestone_id_fkey",
    }).onDelete("set null"),
    ownershipCheckConstraint: ownershipCheck(table.userId, table.teamId),
    userFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "calendar_events_user_id_fkey",
    }).onDelete("cascade"),
    teamFk: foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
      name: "calendar_events_team_id_fkey",
    }).onDelete("cascade"),
  })
);

/**
 * Relação Calendar ↔ Page (seção 19). Muitos-para-muitos: um evento pode
 * apontar para várias Pages (ex: "Treino de sábado" → Estratégias + Missões).
 */
export const calendarEventDocuments = pgTable(
  "calendar_event_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").notNull(),
    documentId: uuid("document_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    eventIdIdx: index("calendar_event_documents_event_id_idx").on(
      table.eventId
    ),
    documentIdIdx: index("calendar_event_documents_document_id_idx").on(
      table.documentId
    ),
    eventDocumentUnique: unique("calendar_event_documents_unique").on(
      table.eventId,
      table.documentId
    ),
    eventFk: foreignKey({
      columns: [table.eventId],
      foreignColumns: [calendarEvents.id],
      name: "calendar_event_documents_event_id_fkey",
    }).onDelete("cascade"),
    documentFk: foreignKey({
      columns: [table.documentId],
      foreignColumns: [documents.id],
      name: "calendar_event_documents_document_id_fkey",
    }).onDelete("cascade"),
  })
);

export type CalendarEventRow = typeof calendarEvents.$inferSelect;
export type NewCalendarEventRow = typeof calendarEvents.$inferInsert;
export type CalendarEventDocumentRow =
  typeof calendarEventDocuments.$inferSelect;
