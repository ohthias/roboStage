import {
  pgTable,
  pgEnum,
  uuid,
  integer,
  serial,
  text,
  boolean,
  jsonb,
  numeric,
  timestamp,
  unique,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { teams } from "./teams";
import { folders } from "./notebook";
import { milestones } from "./milestones";
import { trainingSessions } from "./training";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const testModeEnum = pgEnum("test_mode", [
  "runs",
  "calibrabot",
  "individual",
  "custom",
]);

// ---------------------------------------------------------------------------
// tests — mesma tabela que já existia, mantida aqui como fonte de verdade
// ---------------------------------------------------------------------------

export const tests = pgTable("tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  teamId: uuid("team_id").references(() => teams.id, {
    onDelete: "set null",
  }),
  folderId: uuid("folder_id").references(() => folders.id, {
    onDelete: "set null",
  }),
  milestoneId: uuid("milestone_id").references(() => milestones.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  description: text("description"),
  mode: testModeEnum("mode").notNull().default("runs"),
  season: text("season"),
  status: text("status").notNull().default("draft"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  reopenedAt: timestamp("reopened_at", { withTimezone: true }),
  config: jsonb("config").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastAccessAt: timestamp("last_access_at", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// test_versions — versões do experimento (alteração de garra, ajuste de PID,
// nova coreografia…). Cada execução guarda a versão vigente quando foi
// registrada, então mudar o robô nunca reescreve resultados antigos. É
// independente da versão do protocolo (config.protocol.version) e do
// regulamento da temporada (config.ruleset).
// ---------------------------------------------------------------------------

export const testVersions = pgTable("test_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  testId: uuid("test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  hypothesis: text("hypothesis"),
  /** Lista curta de alterações ("Garra com 3 dedos", "Kp 1.2 → 1.4"). */
  changes: jsonb("changes").notNull().default([]),
  /** Referências e evidências: [{ label, url }] (links e arquivos já hospedados). */
  references: jsonb("references").notNull().default([]),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("test_versions_test_number_unique").on(t.testId, t.number),
  index("test_versions_test_idx").on(t.testId),
]);

// ---------------------------------------------------------------------------
// test_conclusions — descobertas, decisões e próximos passos do teste.
// ---------------------------------------------------------------------------

export const testConclusions = pgTable("test_conclusions", {
  id: uuid("id").primaryKey().defaultRandom(),
  testId: uuid("test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  /** "descoberta" | "decisao" | "proximo_passo" */
  kind: text("kind").notNull().default("descoberta"),
  body: text("body").notNull(),
  versionId: uuid("version_id").references(() => testVersions.id, { onDelete: "set null" }),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("test_conclusions_test_idx").on(t.testId)]);

// ---------------------------------------------------------------------------
// test_executions — já existia (um lançamento/execução); repetida aqui para
// que test_field_values tenha referência tipada. Se já existir em outro
// arquivo do schema, IMPORTE de lá e apague esta definição.
// ---------------------------------------------------------------------------

export const testExecutions = pgTable("test_executions", {
  id: uuid("id").primaryKey().defaultRandom(),
  testId: uuid("test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  executionNumber: integer("execution_number").notNull(),
  notes: text("notes"),
  results: jsonb("results").notNull().default({}),
  // Sessão de treino em que a execução aconteceu (vínculo automático com a
  // sessão em andamento da equipe; ver features/stagebook/lib/training-core.ts).
  trainingSessionId: uuid("training_session_id").references(() => trainingSessions.id, {
    onDelete: "set null",
  }),
  // Quem lançou/operou a rodada. Execuções antigas ficam null ("autor desconhecido").
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  // Versão do experimento vigente no lançamento. Execuções antigas ficam null.
  versionId: uuid("version_id").references(() => testVersions.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (t) => [
  index("test_executions_training_session_idx").on(t.trainingSessionId),
  // Dois lançamentos simultâneos (duas abas) não podem receber o mesmo número.
  // `createTestExecution` conta com esta constraint para detectar a corrida.
  unique("test_executions_test_number_unique").on(t.testId, t.executionNumber),
]);

// ---------------------------------------------------------------------------
// test_links — ligação entre testes. Hoje: um estudo técnico do CalibraBot
// que investiga uma falha vista num teste do Competitivo (antes → estudo →
// depois). Apagar qualquer um dos testes apaga só a ligação.
// ---------------------------------------------------------------------------

export const testLinks = pgTable("test_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Teste onde o problema apareceu (Competitivo). */
  fromTestId: uuid("from_test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  /** Estudo que investiga o problema (CalibraBot/Personalizado). */
  toTestId: uuid("to_test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("investiga"),
  /** Falha que motivou o estudo (rótulo copiado no momento do vínculo). */
  failure: text("failure"),
  note: text("note"),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("test_links_pair_unique").on(t.fromTestId, t.toTestId),
  index("test_links_from_idx").on(t.fromTestId),
  index("test_links_to_idx").on(t.toTestId),
]);

