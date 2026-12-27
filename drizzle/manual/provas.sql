-- Provas, simulados, questões próprias, aulas e planos (Fase 6). Rodar ANTES do deploy.
-- Só acrescenta tabelas novas. Pode rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS "exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"created_by" text DEFAULT 'deleted_user' NOT NULL,
	"kind" text DEFAULT 'prova' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"code" text,
	"require_login" boolean DEFAULT false NOT NULL,
	"duration_minutes" integer,
	"max_attempts" integer DEFAULT 1 NOT NULL,
	"shuffle_questions" boolean DEFAULT true NOT NULL,
	"shuffle_options" boolean DEFAULT true NOT NULL,
	"reveal" text DEFAULT 'encerramento' NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"folder_id" uuid,
	"milestone_id" uuid,
	"session_id" uuid,
	"published_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exams_ownership_xor" CHECK (("user_id" is not null) <> ("team_id" is not null)),
	CONSTRAINT "exams_team_login" CHECK ("team_id" is null or ("require_login" and "code" is null)),
	CONSTRAINT "exams_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
	CONSTRAINT "exams_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE,
	CONSTRAINT "exams_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET DEFAULT,
	CONSTRAINT "exams_folder_id_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE SET NULL,
	CONSTRAINT "exams_milestone_id_milestones_id_fk" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE SET NULL,
	CONSTRAINT "exams_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "training_sessions"("id") ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "exams_code_key" ON "exams" ("code");
CREATE INDEX IF NOT EXISTS "exams_user_idx" ON "exams" ("user_id", "updated_at");
CREATE INDEX IF NOT EXISTS "exams_team_idx" ON "exams" ("team_id", "updated_at");
CREATE INDEX IF NOT EXISTS "exams_session_idx" ON "exams" ("session_id");

CREATE TABLE IF NOT EXISTS "exam_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"created_by" text DEFAULT 'deleted_user' NOT NULL,
	"theme" text NOT NULL,
	"difficulty" text DEFAULT 'medio' NOT NULL,
	"statement" text NOT NULL,
	"code" text,
	"options" jsonb NOT NULL,
	"correct" integer NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"folder_id" uuid,
	"milestone_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_questions_ownership_xor" CHECK (("user_id" is not null) <> ("team_id" is not null)),
	CONSTRAINT "exam_questions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
	CONSTRAINT "exam_questions_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE,
	CONSTRAINT "exam_questions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET DEFAULT,
	CONSTRAINT "exam_questions_folder_id_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE SET NULL,
	CONSTRAINT "exam_questions_milestone_id_milestones_id_fk" FOREIGN KEY ("milestone_id") REFERENCES "milestones"("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "exam_questions_user_idx" ON "exam_questions" ("user_id", "updated_at");
CREATE INDEX IF NOT EXISTS "exam_questions_team_idx" ON "exam_questions" ("team_id", "updated_at");

CREATE TABLE IF NOT EXISTS "exam_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"user_id" text,
	"guest_name" text,
	"token_hash" text,
	"number" integer DEFAULT 1 NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"correct" integer,
	"total" integer,
	"by_theme" jsonb,
	CONSTRAINT "exam_attempts_identity" CHECK (("user_id" is not null) <> ("token_hash" is not null)),
	CONSTRAINT "exam_attempts_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE,
	CONSTRAINT "exam_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "exam_attempts_user_key" ON "exam_attempts" ("exam_id", "user_id", "number");
CREATE UNIQUE INDEX IF NOT EXISTS "exam_attempts_guest_key" ON "exam_attempts" ("exam_id", "token_hash", "number");
CREATE INDEX IF NOT EXISTS "exam_attempts_user_idx" ON "exam_attempts" ("user_id", "started_at");

CREATE TABLE IF NOT EXISTS "exam_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "exam_tags_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE,
	CONSTRAINT "exam_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "exam_tags_key" ON "exam_tags" ("exam_id", "tag_id");
CREATE INDEX IF NOT EXISTS "exam_tags_tag_idx" ON "exam_tags" ("tag_id");

CREATE TABLE IF NOT EXISTS "exam_question_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "exam_question_tags_question_id_exam_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "exam_questions"("id") ON DELETE CASCADE,
	CONSTRAINT "exam_question_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "exam_question_tags_key" ON "exam_question_tags" ("question_id", "tag_id");
CREATE INDEX IF NOT EXISTS "exam_question_tags_tag_idx" ON "exam_question_tags" ("tag_id");

CREATE TABLE IF NOT EXISTS "teaching_docs" (
	"document_id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"slug" text,
	"published_title" text,
	"published_content" jsonb,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teaching_docs_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "teaching_docs_slug_key" ON "teaching_docs" ("slug");
