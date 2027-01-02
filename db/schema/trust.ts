import { sql } from "drizzle-orm";
import { boolean, foreignKey, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Central de Segurança e Transparência (features/trust). Cada tabela põe em
 * prática uma parte dos Termos; a seção está no comentário.
 *
 * Travas do banco em `drizzle/0030_central_de_seguranca.sql`: a auditoria e as
 * explicações enviadas pelas pessoas não podem ser alteradas depois.
 */

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

/** Cada versão dos textos legais que a conta aceitou (Termos, 35). */
export const legalAcceptances = pgTable(
  "legal_acceptances",
  {
    id: id(),
    userId: text("user_id").notNull(),
    version: text("version").notNull(),
    acceptedAt: at("accepted_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("legal_acceptances_user_version_unique").on(t.userId, t.version),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "legal_acceptances_user_id_fkey" }).onDelete("cascade"),
  ],
);

/** Histórico de atividades da conta. Só a própria pessoa vê. Nunca guarda conteúdo nem IP. */
export const accountEvents = pgTable(
  "account_events",
  {
    id: id(),
    userId: text("user_id").notNull(),
    /** Ver `ACCOUNT_EVENTS` em features/trust/lib/catalog.ts. */
    kind: text("kind").notNull(),
    data: jsonb("data").$type<Record<string, string | number | null>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [
    index("account_events_user_idx").on(t.userId, t.createdAt),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "account_events_user_id_fkey" }).onDelete("cascade"),
  ],
);

/** Autorização do responsável por uma conta de menor de 12 anos (Termos, 5; LGPD, art. 14). */
export const accountGuardians = pgTable(
  "account_guardians",
  {
    id: id(),
    userId: text("user_id").notNull(),
    guardianName: text("guardian_name").notNull(),
    guardianEmail: text("guardian_email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: at("expires_at").notNull(),
    /** Null = aguardando. */
    decision: text("decision").$type<"approved" | "declined" | "revoked">(),
    decidedAt: at("decided_at"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("account_guardians_token_unique").on(t.tokenHash),
    index("account_guardians_user_idx").on(t.userId, t.createdAt),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "account_guardians_user_id_fkey" }).onDelete("cascade"),
  ],
);

/** Denúncias, falhas de segurança, pedidos sobre dados e contestações (Termos, 10, 31.1 e 33). */
export const safetyCases = pgTable(
  "safety_cases",
  {
    id: id(),
    /** Protocolo que a pessoa recebe. */
    code: text("code").notNull(),
    kind: text("kind").$type<"report" | "security" | "data" | "appeal">().notNull(),
    category: text("category").notNull(),
    /** Null = enviado sem login. Nunca é mostrado à pessoa denunciada. */
    reporterId: text("reporter_id"),
    /** Só de quem enviou sem login e quer resposta. */
    contactEmail: text("contact_email"),
    involvesMinor: boolean("involves_minor").notNull().default(false),
    priority: text("priority").$type<"normal" | "urgent">().notNull().default("normal"),
    pageUrl: text("page_url"),
    description: text("description").notNull(),
    /** Conteúdo denunciado, como estava na hora. */
    snapshot: text("snapshot"),
    /** Conta envolvida, quando se sabe. */
    subjectId: text("subject_id"),
    /** Medida ou alerta contestado: `measure:<uuid>` ou `alert:<uuid>`. */
    related: text("related"),
    status: text("status").$type<"open" | "in_review" | "closed">().notNull().default("open"),
    outcome: text("outcome"),
    /** Resposta para quem enviou. */
    response: text("response"),
    /** Prazo legal (pedidos sobre dados: 15 dias). */
    dueAt: at("due_at"),
    closedAt: at("closed_at"),
    createdAt: createdAt(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("safety_cases_code_unique").on(t.code),
    index("safety_cases_queue_idx").on(t.status, t.priority, t.createdAt),
    index("safety_cases_reporter_idx").on(t.reporterId, t.createdAt),
    foreignKey({ columns: [t.reporterId], foreignColumns: [users.id], name: "safety_cases_reporter_id_fkey" }).onDelete("set null"),
    foreignKey({ columns: [t.subjectId], foreignColumns: [users.id], name: "safety_cases_subject_id_fkey" }).onDelete("set null"),
  ],
);

/** Alerta do Stage Integrity (Termos, 8.1). O registro original nunca é tocado. */
export const integrityEvents = pgTable(
  "integrity_events",
  {
    id: id(),
    /** Conta que fez o registro: só ela e a revisão veem o alerta. */
    userId: text("user_id").notNull(),
    category: text("category").notNull(),
    rule: text("rule").notNull(),
    product: text("product").notNull(),
    resourceId: text("resource_id"),
    resourceLabel: text("resource_label"),
    /** Valores que dispararam a regra: antes, depois, contagens. */
    evidence: jsonb("evidence").$type<Record<string, string | number | null>>().notNull().default({}),
    severity: text("severity").$type<"low" | "medium" | "high">().notNull(),
    /** Chance de haver uma explicação comum. */
    legitChance: text("legit_chance").$type<"low" | "medium" | "high">().notNull(),
    status: text("status").$type<"waiting" | "answered" | "technical" | "closed" | "confirmed">().notNull().default("waiting"),
    createdAt: createdAt(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("integrity_events_user_idx").on(t.userId, t.createdAt),
    index("integrity_events_status_idx").on(t.status, t.createdAt),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "integrity_events_user_id_fkey" }).onDelete("cascade"),
  ],
);

/** Explicação da pessoa. Só acrescenta: cada resposta é uma linha nova. */
export const integrityResponses = pgTable(
  "integrity_responses",
  {
    id: id(),
    eventId: uuid("event_id").notNull(),
    reason: text("reason").notNull(),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("integrity_responses_event_idx").on(t.eventId, t.createdAt),
    foreignKey({ columns: [t.eventId], foreignColumns: [integrityEvents.id], name: "integrity_responses_event_id_fkey" }).onDelete("cascade"),
  ],
);

/** Passo da revisão humana de um alerta. */
export const integrityDecisions = pgTable(
  "integrity_decisions",
  {
    id: id(),
    eventId: uuid("event_id").notNull(),
    reviewerId: text("reviewer_id"),
    decision: text("decision").$type<"closed" | "more_info" | "technical" | "confirmed">().notNull(),
    /** A pessoa lê este texto. */
    message: text("message").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("integrity_decisions_event_idx").on(t.eventId, t.createdAt),
    foreignKey({ columns: [t.eventId], foreignColumns: [integrityEvents.id], name: "integrity_decisions_event_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.reviewerId], foreignColumns: [users.id], name: "integrity_decisions_reviewer_id_fkey" }).onDelete("set null"),
  ],
);

/** Medida sobre uma conta, sempre decidida por uma pessoa (Termos, 33). */
export const accountMeasures = pgTable(
  "account_measures",
  {
    id: id(),
    userId: text("user_id").notNull(),
    kind: text("kind").$type<"warning" | "restriction" | "suspension">().notNull(),
    /** Em restrição: `publish`, `comment`, `invite`, `upload`. */
    scopes: text("scopes").array().notNull().default(sql`'{}'::text[]`),
    /** Regra dos Termos aplicada (`MEASURE_RULES`). */
    rule: text("rule").notNull(),
    /** Motivo que a pessoa lê. */
    reason: text("reason").notNull(),
    /** Null = sem prazo. */
    endsAt: at("ends_at"),
    decidedBy: text("decided_by"),
    revokedAt: at("revoked_at"),
    revokedBy: text("revoked_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("account_measures_user_idx").on(t.userId, t.createdAt),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "account_measures_user_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.decidedBy], foreignColumns: [users.id], name: "account_measures_decided_by_fkey" }).onDelete("set null"),
    foreignKey({ columns: [t.revokedBy], foreignColumns: [users.id], name: "account_measures_revoked_by_fkey" }).onDelete("set null"),
  ],
);

/**
 * O que a equipe do RoboStage fez (Termos, 28). Só inclusão: o banco recusa
 * mudar ou apagar. Sem chave estrangeira de propósito, para sobreviver à
 * exclusão de contas (os ids viram "Desconhecido").
 */
export const trustAuditLog = pgTable(
  "trust_audit_log",
  {
    id: id(),
    actorId: text("actor_id").notNull(),
    action: text("action").notNull(),
    /** Sobre o quê: `case:<uuid>`, `alert:<uuid>`, `measure:<uuid>`. */
    target: text("target"),
    subjectId: text("subject_id"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("trust_audit_log_created_idx").on(t.createdAt), index("trust_audit_log_target_idx").on(t.target)],
);

export type SafetyCaseRow = typeof safetyCases.$inferSelect;
export type IntegrityEventRow = typeof integrityEvents.$inferSelect;
export type AccountMeasureRow = typeof accountMeasures.$inferSelect;
export type AccountEventRow = typeof accountEvents.$inferSelect;
