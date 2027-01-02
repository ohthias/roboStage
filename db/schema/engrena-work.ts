import {
  pgTable,
  uuid,
  text,
  jsonb,
  integer,
  boolean,
  date,
  timestamp,
  doublePrecision,
  index,
  uniqueIndex,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { teams } from "./teams";
import { boardCards, boards } from "./boards";
import { calendarEvents } from "./calendar";

/**
 * Engrena · Etapas 4–6 (planejamento, conhecimento, colaboração).
 * Só tabelas e colunas NOVAS. Mesmo esquema de dono: pessoal (user_id) OU
 * equipe (team_id), nunca os dois.
 */
const ownershipCheck = (name: string, userIdCol: any, teamIdCol: any) =>
  check(
    name,
    sql`(${userIdCol} is not null and ${teamIdCol} is null) or (${userIdCol} is null and ${teamIdCol} is not null)`,
  );

const owner = (prefix: string) => (t: { userId: any; teamId: any }) => [
  index(`${prefix}_user_idx`).on(t.userId),
  index(`${prefix}_team_idx`).on(t.teamId),
  ownershipCheck(`${prefix}_ownership_xor`, t.userId, t.teamId),
  foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: `${prefix}_user_id_fkey` }).onDelete("cascade"),
  foreignKey({ columns: [t.teamId], foreignColumns: [teams.id], name: `${prefix}_team_id_fkey` }).onDelete("cascade"),
];

/* ------------------------------------------------------------------ */
/*  Acervo                                                             */
/* ------------------------------------------------------------------ */

/**
 * Arquivos enviados direto ao Acervo (Cloudflare R2, mesmo fluxo de URL
 * pré-assinada do QuickBrick). Fotos e projetos do Studio continuam nas
 * tabelas do QuickBrick: o Acervo os lista sem copiar.
 */
export const engrenaAssets = pgTable(
  "engrena_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    objectKey: text("object_key").notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    /** imagem | video | pdf | codigo | modelagem | studio | dados | documento | outro */
    category: text("category").notNull().default("outro"),
    title: text("title"),
    description: text("description"),
    season: text("season"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [...owner("engrena_assets")(t), uniqueIndex("engrena_assets_object_key_unique").on(t.objectKey)],
);

/* ------------------------------------------------------------------ */
/*  Registros de decisão                                               */
/* ------------------------------------------------------------------ */

export type DecisionAlternative = { id: string; title: string; pros: string; cons: string; chosen: boolean };

export const engrenaDecisions = pgTable(
  "engrena_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    title: text("title").notNull(),
    /** proposta | decidida | revisada | substituida */
    status: text("status").notNull().default("decidida"),
    context: text("context"),
    problem: text("problem"),
    alternatives: jsonb("alternatives").$type<DecisionAlternative[]>().notNull().default([]),
    decision: text("decision"),
    justification: text("justification"),
    evidence: text("evidence"),
    /** Ids de usuários que participaram (membros do espaço). */
    participants: jsonb("participants").$type<string[]>().notNull().default([]),
    decidedOn: date("decided_on", { mode: "string" }),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => owner("engrena_decisions")(t),
);

/* ------------------------------------------------------------------ */
/*  Ciclos de desenvolvimento                                          */
/* ------------------------------------------------------------------ */

/** Período opcional que agrupa recursos (vínculo "contem" da Trama). */
export const engrenaCycles = pgTable(
  "engrena_cycles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    name: text("name").notNull(),
    goal: text("goal"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    /** planejado | ativo | concluido */
    status: text("status").notNull().default("planejado"),
    retrospective: text("retrospective"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [...owner("engrena_cycles")(t), check("engrena_cycles_dates", sql`${t.endsOn} >= ${t.startsOn}`)],
);

/* ------------------------------------------------------------------ */
/*  Colaboração                                                        */
/* ------------------------------------------------------------------ */

/** Comentários em qualquer recurso do Engrena (polimórfico, como a Trama). */
export const engrenaComments = pgTable(
  "engrena_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    resourceKind: text("resource_kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    body: text("body").notNull(),
    mentions: jsonb("mentions").$type<string[]>().notNull().default([]),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
  },
  (t) => [...owner("engrena_comments")(t), index("engrena_comments_resource_idx").on(t.resourceKind, t.resourceId, t.createdAt)],
);

/** Pedido de revisão de um recurso para um membro do espaço. */
export const engrenaReviewRequests = pgTable(
  "engrena_review_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    resourceKind: text("resource_kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    requestedBy: text("requested_by").notNull(),
    reviewerId: text("reviewer_id").notNull(),
    message: text("message"),
    /** pendente | aprovado | alteracoes | cancelado */
    status: text("status").notNull().default("pendente"),
    response: text("response"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    ...owner("engrena_review_requests")(t),
    index("engrena_review_requests_reviewer_idx").on(t.reviewerId, t.status),
    index("engrena_review_requests_resource_idx").on(t.resourceKind, t.resourceId),
    foreignKey({ columns: [t.reviewerId], foreignColumns: [users.id], name: "engrena_review_requests_reviewer_fkey" }).onDelete("cascade"),
  ],
);

/* ------------------------------------------------------------------ */
/*  Kanban                                                             */
/* ------------------------------------------------------------------ */

export const boardCardSubtasks = pgTable(
  "board_card_subtasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cardId: uuid("card_id").notNull(),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    position: doublePrecision("position").notNull().default(0),
    doneAt: timestamp("done_at", { withTimezone: true }),
    doneBy: text("done_by"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("board_card_subtasks_card_idx").on(t.cardId, t.position),
    foreignKey({ columns: [t.cardId], foreignColumns: [boardCards.id], name: "board_card_subtasks_card_id_fkey" }).onDelete("cascade"),
  ],
);

/** "card_id depende de depends_on_id" (no mesmo quadro). */
export const boardCardDependencies = pgTable(
  "board_card_dependencies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cardId: uuid("card_id").notNull(),
    dependsOnId: uuid("depends_on_id").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("board_card_dependencies_unique").on(t.cardId, t.dependsOnId),
    index("board_card_dependencies_depends_idx").on(t.dependsOnId),
    check("board_card_dependencies_not_self", sql`${t.cardId} <> ${t.dependsOnId}`),
    foreignKey({ columns: [t.cardId], foreignColumns: [boardCards.id], name: "board_card_dependencies_card_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.dependsOnId], foreignColumns: [boardCards.id], name: "board_card_dependencies_depends_on_id_fkey" }).onDelete("cascade"),
  ],
);

/** Histórico de alterações de um card. */
export const boardCardHistory = pgTable(
  "board_card_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cardId: uuid("card_id").notNull(),
    boardId: uuid("board_id").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("board_card_history_card_idx").on(t.cardId, t.createdAt),
    foreignKey({ columns: [t.cardId], foreignColumns: [boardCards.id], name: "board_card_history_card_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.boardId], foreignColumns: [boards.id], name: "board_card_history_board_id_fkey" }).onDelete("cascade"),
  ],
);

/* ------------------------------------------------------------------ */
/*  Calendário                                                         */
/* ------------------------------------------------------------------ */

/** Categorias personalizadas de eventos (além dos tipos padrão). */
export const calendarCategories = pgTable(
  "calendar_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    name: text("name").notNull(),
    color: text("color").notNull().default("#82927D"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => owner("calendar_categories")(t),
);

/** Lembretes já entregues (um por ocorrência e pessoa). */
export const calendarRemindersSent = pgTable(
  "calendar_reminders_sent",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").notNull(),
    userId: text("user_id").notNull(),
    occurrenceAt: timestamp("occurrence_at", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("calendar_reminders_sent_unique").on(t.eventId, t.userId, t.occurrenceAt),
    foreignKey({ columns: [t.eventId], foreignColumns: [calendarEvents.id], name: "calendar_reminders_sent_event_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "calendar_reminders_sent_user_id_fkey" }).onDelete("cascade"),
  ],
);

export type EngrenaAssetRow = typeof engrenaAssets.$inferSelect;
export type EngrenaDecisionRow = typeof engrenaDecisions.$inferSelect;
export type EngrenaCycleRow = typeof engrenaCycles.$inferSelect;
