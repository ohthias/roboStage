import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { DELETED_USER_ID } from "../../features/stagebook/lib/deleted-user";
import { documents, folders } from "./notebook";
import { milestones } from "./milestones";
import { tags } from "./tags";
import { teams } from "./teams";
import { trainingSessions } from "./training";
import { users } from "./users";

export type Difficulty = "facil" | "medio" | "dificil";

/**
 * Questão DENTRO da prova. É uma foto: mudar o banco depois não muda uma prova
 * já montada, senão a nota de quem respondeu mudaria junto. `id` é sorteado,
 * para o navegador do aluno não reconhecer a questão do banco público por ele.
 */
export type ExamItem = {
  id: string;
  /** Origem: questão do banco da RoboStage (`n3-07`) ou própria (uuid). */
  bank?: string;
  question?: string;
  theme: string;
  difficulty: Difficulty;
  statement: string;
  code?: string;
  options: string[];
  correct: number;
  explanation: string;
};

/** Quando o aluno vê nota e gabarito. Ver `feedbackFor` em features/ensino. */
export type ExamReveal = "encerramento" | "envio" | "nota" | "nunca";
export type ExamKind = "prova" | "simulado";
export type ExamStatus = "draft" | "open" | "closed";

const stamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};
const author = () => text("created_by").notNull().default(DELETED_USER_ID).references(() => users.id, { onDelete: "set default" });

/** Prova ou simulado, de um professor (`user_id`) ou de uma equipe (`team_id`). */
export const exams = pgTable(
  "exams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    createdBy: author(),
    kind: text("kind").$type<ExamKind>().notNull().default("prova"),
    status: text("status").$type<ExamStatus>().notNull().default("draft"),
    title: text("title").notNull(),
    description: text("description"),
    items: jsonb("items").$type<ExamItem[]>().notNull().default([]),
    /** Código de acesso. Só provas fora de equipe; some quando o autor encerra. */
    code: text("code"),
    requireLogin: boolean("require_login").notNull().default(false),
    durationMinutes: integer("duration_minutes"),
    maxAttempts: integer("max_attempts").notNull().default(1),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
    shuffleOptions: boolean("shuffle_options").notNull().default(true),
    reveal: text("reveal").$type<ExamReveal>().notNull().default("encerramento"),
    opensAt: timestamp("opens_at", { withTimezone: true }),
    closesAt: timestamp("closes_at", { withTimezone: true }),
    folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
    milestoneId: uuid("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
    /** Treino da equipe em que a prova será aplicada. Eventos do calendário entram pela Trama. */
    sessionId: uuid("session_id").references(() => trainingSessions.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...stamps,
  },
  (t) => [
    uniqueIndex("exams_code_key").on(t.code),
    index("exams_user_idx").on(t.userId, t.updatedAt),
    index("exams_team_idx").on(t.teamId, t.updatedAt),
    index("exams_session_idx").on(t.sessionId),
    check("exams_ownership_xor", sql`(${t.userId} is not null) <> (${t.teamId} is not null)`),
    // Prova de equipe é sempre com login e nunca tem código.
    check("exams_team_login", sql`${t.teamId} is null or (${t.requireLogin} and ${t.code} is null)`),
  ],
);

/** Questão própria. Contém o gabarito: na equipe, só técnico e mentor leem. */
export const examQuestions = pgTable(
  "exam_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    createdBy: author(),
    theme: text("theme").notNull(),
    difficulty: text("difficulty").$type<Difficulty>().notNull().default("medio"),
    statement: text("statement").notNull(),
    code: text("code"),
    options: jsonb("options").$type<string[]>().notNull(),
    correct: integer("correct").notNull(),
    explanation: text("explanation").notNull().default(""),
    folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
    milestoneId: uuid("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
    ...stamps,
  },
  (t) => [
    index("exam_questions_user_idx").on(t.userId, t.updatedAt),
    index("exam_questions_team_idx").on(t.teamId, t.updatedAt),
    check("exam_questions_ownership_xor", sql`(${t.userId} is not null) <> (${t.teamId} is not null)`),
  ],
);

/**
 * Tentativa de um aluno. Com login: `user_id`. Sem login: só o nome que ele
 * digitou e o hash de um código que fica no navegador dele, para retomar.
 */
export const examAttempts = pgTable(
  "exam_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    examId: uuid("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
    userId: text("user_id"),
    guestName: text("guest_name"),
    tokenHash: text("token_hash"),
    number: integer("number").notNull().default(1),
    /** Questão → índice ORIGINAL da alternativa (não a posição vista na tela). */
    answers: jsonb("answers").$type<Record<string, number>>().notNull().default({}),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    correct: integer("correct"),
    total: integer("total"),
    byTheme: jsonb("by_theme").$type<{ theme: string; correct: number; total: number }[]>(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "exam_attempts_user_id_fkey" }).onDelete("cascade"),
    uniqueIndex("exam_attempts_user_key").on(t.examId, t.userId, t.number),
    uniqueIndex("exam_attempts_guest_key").on(t.examId, t.tokenHash, t.number),
    index("exam_attempts_user_idx").on(t.userId, t.startedAt),
    check("exam_attempts_identity", sql`(${t.userId} is not null) <> (${t.tokenHash} is not null)`),
  ],
);

export const examTags = pgTable(
  "exam_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    examId: uuid("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("exam_tags_key").on(t.examId, t.tagId), index("exam_tags_tag_idx").on(t.tagId)],
);

export const examQuestionTags = pgTable(
  "exam_question_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id").notNull().references(() => examQuestions.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("exam_question_tags_key").on(t.questionId, t.tagId), index("exam_question_tags_tag_idx").on(t.tagId)],
);

/** Trilha: aulas em sequência, com um link só para a turma. */
export const teachingTrails = pgTable(
  "teaching_trails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    /** Endereço público (`/aula/trilha/…`). Nulo = só o espaço vê. */
    slug: text("slug"),
    ...stamps,
  },
  (t) => [
    uniqueIndex("teaching_trails_slug_key").on(t.slug),
    index("teaching_trails_user_idx").on(t.userId),
    index("teaching_trails_team_idx").on(t.teamId),
    check("teaching_trails_ownership_xor", sql`(${t.userId} is not null) <> (${t.teamId} is not null)`),
  ],
);

/**
 * Páginas do Engrena que são aula ou plano de aula. O conteúdo continua no
 * documento; aqui fica o tipo e, na aula publicada, a versão que os alunos veem.
 */
export const teachingDocs = pgTable(
  "teaching_docs",
  {
    documentId: uuid("document_id").primaryKey().references(() => documents.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"aula" | "plano">().notNull(),
    /** Endereço público da aula (`/aula/…`), sorteado. Nulo = rascunho. */
    slug: text("slug"),
    publishedTitle: text("published_title"),
    publishedContent: jsonb("published_content").$type<Record<string, unknown>>(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Turma, como o professor chama ("7º B"). Nunca nomes de alunos. */
    className: text("class_name"),
    subject: text("subject"),
    minutes: integer("minutes"),
    /** Dia da aula, em Brasília. */
    scheduledOn: date("scheduled_on", { mode: "string" }),
    taughtAt: timestamp("taught_at", { withTimezone: true }),
    trailId: uuid("trail_id").references(() => teachingTrails.id, { onDelete: "set null" }),
    trailOrder: integer("trail_order").notNull().default(0),
    /** O plano desta aula, ou a aula deste plano. */
    pairId: uuid("pair_id").references(() => documents.id, { onDelete: "set null" }),
    /** Visual do telão (`Look`, em features/ensino/lib/slides.ts). */
    look: jsonb("look").$type<Record<string, unknown>>(),
    /** Aula ao vivo: a parte que está no telão. Vale só enquanto `live_at` é recente. */
    liveStep: integer("live_step"),
    liveAt: timestamp("live_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("teaching_docs_slug_key").on(t.slug), index("teaching_docs_trail_idx").on(t.trailId, t.trailOrder)],
);

export type ExamRow = typeof exams.$inferSelect;
export type ExamQuestionRow = typeof examQuestions.$inferSelect;
export type ExamAttemptRow = typeof examAttempts.$inferSelect;
