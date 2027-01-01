-- Aulas: turma, tema, data, trilha, par plano e aula, e aula ao vivo.
-- Rodar ANTES do deploy (`npm run db:migrate`). Pode rodar mais de uma vez.
-- Só acrescenta: as aulas e os planos que existem continuam como estão.

CREATE TABLE IF NOT EXISTS "teaching_trails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text REFERENCES "users"("id") ON DELETE cascade,
	"team_id" uuid REFERENCES "teams"("id") ON DELETE cascade,
	"title" text NOT NULL,
	"description" text,
	"slug" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teaching_trails_ownership_xor" CHECK (("user_id" is not null) <> ("team_id" is not null))
);

CREATE UNIQUE INDEX IF NOT EXISTS "teaching_trails_slug_key" ON "teaching_trails" ("slug");
CREATE INDEX IF NOT EXISTS "teaching_trails_user_idx" ON "teaching_trails" ("user_id");
CREATE INDEX IF NOT EXISTS "teaching_trails_team_idx" ON "teaching_trails" ("team_id");

ALTER TABLE "teaching_docs"
	ADD COLUMN IF NOT EXISTS "class_name" text,
	ADD COLUMN IF NOT EXISTS "subject" text,
	ADD COLUMN IF NOT EXISTS "minutes" integer,
	ADD COLUMN IF NOT EXISTS "scheduled_on" date,
	ADD COLUMN IF NOT EXISTS "taught_at" timestamp with time zone,
	ADD COLUMN IF NOT EXISTS "trail_id" uuid REFERENCES "teaching_trails"("id") ON DELETE set null,
	ADD COLUMN IF NOT EXISTS "trail_order" integer DEFAULT 0 NOT NULL,
	ADD COLUMN IF NOT EXISTS "pair_id" uuid REFERENCES "documents"("id") ON DELETE set null,
	ADD COLUMN IF NOT EXISTS "live_step" integer,
	ADD COLUMN IF NOT EXISTS "live_at" timestamp with time zone;

CREATE INDEX IF NOT EXISTS "teaching_docs_trail_idx" ON "teaching_docs" ("trail_id", "trail_order");
