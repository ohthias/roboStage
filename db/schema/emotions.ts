import {
  boolean,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

/**
 * Faz Parte.
 *
 * Duas áreas separadas de propósito, sem nenhuma ligação entre si:
 *
 * 1. **Relatos** (`eet_stories`, `eet_story_events`, `eet_story_requests`):
 *    histórias que a pessoa ENVIA para publicação. Passam por moderação e só
 *    aparecem no site com `status = 'published'` e sem pedido de remoção.
 *
 * 2. **Reflexões** (`eet_reflections`): o que a pessoa escreve na "Pausa para
 *    sentir". São privadas: só a própria pessoa lê. Não existe fluxo de
 *    publicação, nem leitura pela moderação, nem compartilhamento com equipe.
 */

/** Ciclo de vida de um relato. Ver `features/emotions/lib/story-status.ts`. */
export const eetStoryStatusEnum = pgEnum("eet_story_status", [
  "draft", // rascunho: só a pessoa autora vê
  "pending", // enviado, aguardando análise
  "in_review", // alguém da moderação está analisando
  "approved", // aprovado, ainda não publicado
  "published", // no site
  "rejected", // não publicado (com motivo para a pessoa autora)
]);

export const eetStories = pgTable(
  "eet_stories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Conta que enviou. Nunca aparece no site (nem nome, nem e-mail). */
    authorId: text("author_id").notNull(),
    /** Definido na publicação; estável depois disso. */
    slug: text("slug"),
    title: text("title").notNull().default(""),
    body: text("body").notNull().default(""),
    /** Nome público ou pseudônimo. Ignorado quando `anonymous`. */
    displayName: text("display_name"),
    anonymous: boolean("anonymous").notNull().default(false),
    /** competidor | mentor | ex_competidor | outro */
    role: text("role").notNull().default("competidor"),
    roleOther: text("role_other"),
    team: text("team"),
    modality: text("modality"),
    season: text("season"),
    /** Tema do relato (`STORY_THEMES`). */
    theme: text("theme").notNull().default("aprendizados-para-vida"),
    /** Chave da capa no R2 (`eet/stories/<id>/...`). */
    coverKey: text("cover_key"),
    coverAlt: text("cover_alt"),
    status: eetStoryStatusEnum("status").notNull().default("draft"),

    /** Consentimento para publicação e uso editorial, registrado no envio. */
    consentAt: timestamp("consent_at", { withTimezone: true }),
    /** A pessoa declarou que não identifica terceiros sem autorização. */
    thirdPartyAck: boolean("third_party_ack").notNull().default(false),
    /** Menor de 18 anos: exige autorização do responsável. */
    isMinor: boolean("is_minor").notNull().default(false),
    guardianName: text("guardian_name"),
    guardianConsentAt: timestamp("guardian_consent_at", { withTimezone: true }),

    /** Motivo mostrado à pessoa autora quando o relato não é publicado. */
    rejectionReason: text("rejection_reason"),
    /** Nota interna da moderação. Nunca vai para a pessoa autora nem para o site. */
    moderatorNote: text("moderator_note"),
    /** A moderação mudou título ou texto (a pessoa autora é avisada). */
    editedByModeration: boolean("edited_by_moderation").notNull().default(false),
    reviewerId: text("reviewer_id"),

    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /**
     * A pessoa pediu remoção. O relato sai do site NA HORA (não espera a
     * moderação) e não pode ser publicado de novo; a moderação só confirma a
     * exclusão definitiva.
     */
    removalRequestedAt: timestamp("removal_requested_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("eet_stories_slug_unique").on(table.slug).where(sql`${table.slug} is not null`),
    index("eet_stories_author_idx").on(table.authorId, table.updatedAt),
    index("eet_stories_status_idx").on(table.status, table.updatedAt),
    index("eet_stories_public_idx").on(table.theme, table.publishedAt).where(sql`${table.status} = 'published'`),
    foreignKey({ columns: [table.authorId], foreignColumns: [users.id], name: "eet_stories_author_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [table.reviewerId], foreignColumns: [users.id], name: "eet_stories_reviewer_id_fkey" }).onDelete("set null"),
  ],
);

/**
 * Pedido de autorização enviado por e-mail ao responsável por um menor. O link
 * leva um código de uso pessoal; aqui fica só o hash dele. A resposta do
 * responsável é o que preenche `eet_stories.guardian_consent_at`.
 */
export const eetGuardianRequests = pgTable(
  "eet_guardian_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storyId: uuid("story_id").notNull(),
    guardianName: text("guardian_name").notNull(),
    guardianEmail: text("guardian_email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Null = aguardando. */
    decision: text("decision").$type<"approved" | "declined" | "revoked">(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("eet_guardian_requests_token_unique").on(table.tokenHash),
    index("eet_guardian_requests_story_idx").on(table.storyId),
    foreignKey({ columns: [table.storyId], foreignColumns: [eetStories.id], name: "eet_guardian_requests_story_id_fkey" }).onDelete("cascade"),
  ],
);

/** Histórico de um relato (envio, análise, edição, publicação…), para a moderação. */
export const eetStoryEvents = pgTable(
  "eet_story_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storyId: uuid("story_id").notNull(),
    actorId: text("actor_id"),
    /** `submitted`, `review_started`, `approved`, `published`, `rejected`, `edited`… */
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("eet_story_events_story_idx").on(table.storyId, table.createdAt),
    foreignKey({ columns: [table.storyId], foreignColumns: [eetStories.id], name: "eet_story_events_story_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [table.actorId], foreignColumns: [users.id], name: "eet_story_events_actor_id_fkey" }).onDelete("set null"),
  ],
);

/** Pedidos de correção ou remoção feitos pela pessoa autora. */
export const eetStoryRequests = pgTable(
  "eet_story_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storyId: uuid("story_id").notNull(),
    requesterId: text("requester_id").notNull(),
    /** correction | removal */
    kind: text("kind").notNull(),
    message: text("message"),
    /** open | done | declined */
    status: text("status").notNull().default("open"),
    response: text("response"),
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("eet_story_requests_story_idx").on(table.storyId),
    index("eet_story_requests_open_idx").on(table.status, table.createdAt),
    foreignKey({ columns: [table.storyId], foreignColumns: [eetStories.id], name: "eet_story_requests_story_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [table.requesterId], foreignColumns: [users.id], name: "eet_story_requests_requester_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [table.resolvedBy], foreignColumns: [users.id], name: "eet_story_requests_resolved_by_fkey" }).onDelete("set null"),
  ],
);

/**
 * Reflexões da "Pausa para sentir". Privadas: toda consulta filtra por
 * `user_id` da sessão, e nenhuma tela de moderação lê esta tabela.
 */
export const eetReflections = pgTable(
  "eet_reflections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    /** Chave da pergunta (`REFLECTION_PROMPTS`) ou null para escrita livre. */
    promptKey: text("prompt_key"),
    /** Palavras escolhidas para nomear o que sente (`FEELING_WORDS`). */
    feelings: text("feelings").array().notNull().default(sql`'{}'::text[]`),
    body: text("body").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("eet_reflections_user_idx").on(table.userId, table.updatedAt),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "eet_reflections_user_id_fkey" }).onDelete("cascade"),
  ],
);

export type EetStoryRow = typeof eetStories.$inferSelect;
export type EetStoryStatus = (typeof eetStoryStatusEnum.enumValues)[number];
export type EetReflectionRow = typeof eetReflections.$inferSelect;
export type EetStoryRequestRow = typeof eetStoryRequests.$inferSelect;
