-- LabTest · Competitivo: versões do experimento e conclusões.
--
-- Só acrescenta (nada é apagado ou reescrito):
-- - `test_versions`: versões do experimento de cada teste;
-- - `test_conclusions`: descobertas, decisões e próximos passos;
-- - `test_executions.version_id` (nullable): versão vigente no lançamento.
-- - `test_links`: estudo do CalibraBot ligado a uma falha de um teste competitivo.
--   Execuções antigas ficam null, sem backfill.
-- O enum `test_mode` continua com "runs": o modo Competitivo reaproveita esse
-- valor para manter IDs, links e dados históricos.
CREATE TABLE IF NOT EXISTS "test_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"hypothesis" text,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"references" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_versions_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "test_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "test_versions_test_number_unique" UNIQUE("test_id","number")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "test_versions_test_idx" ON "test_versions" USING btree ("test_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "test_conclusions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_id" uuid NOT NULL,
	"kind" text DEFAULT 'descoberta' NOT NULL,
	"body" text NOT NULL,
	"version_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_conclusions_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "test_conclusions_version_id_test_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."test_versions"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "test_conclusions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "test_conclusions_test_idx" ON "test_conclusions" USING btree ("test_id");--> statement-breakpoint
ALTER TABLE "test_executions" ADD COLUMN IF NOT EXISTS "version_id" uuid;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "test_executions" ADD CONSTRAINT "test_executions_version_id_test_versions_id_fk"
    FOREIGN KEY ("version_id") REFERENCES "public"."test_versions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "test_executions_version_idx" ON "test_executions" USING btree ("version_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "test_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_test_id" uuid NOT NULL,
	"to_test_id" uuid NOT NULL,
	"kind" text DEFAULT 'investiga' NOT NULL,
	"failure" text,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_links_from_test_id_tests_id_fk" FOREIGN KEY ("from_test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "test_links_to_test_id_tests_id_fk" FOREIGN KEY ("to_test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "test_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "test_links_pair_unique" UNIQUE("from_test_id","to_test_id")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "test_links_from_idx" ON "test_links" USING btree ("from_test_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "test_links_to_idx" ON "test_links" USING btree ("to_test_id");
