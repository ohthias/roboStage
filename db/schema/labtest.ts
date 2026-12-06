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
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (t) => [
  index("test_executions_training_session_idx").on(t.trainingSessionId),
  // Dois lançamentos simultâneos (duas abas) não podem receber o mesmo número.
  // `createTestExecution` conta com esta constraint para detectar a corrida.
  unique("test_executions_test_number_unique").on(t.testId, t.executionNumber),
]);