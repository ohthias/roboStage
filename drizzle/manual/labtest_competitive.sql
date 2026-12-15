-- ---------------------------------------------------------------------------
-- LabTest · Competitivo: versões do experimento e conclusões — inserção
-- manual (equivale a drizzle/0015_labtest_competitive.sql). Pode rodar mais de
-- uma vez. Rodar no SQL Editor do Neon (ou psql).
--
-- Só acrescenta; nada é apagado nem reescrito:
-- - `test_versions`: versões do experimento de cada teste;
-- - `test_conclusions`: descobertas, decisões e próximos passos;
-- - `test_executions.version_id` (nullable): versão vigente no lançamento.
--   Execuções antigas ficam null, sem backfill;
-- - `test_links`: estudo do CalibraBot ligado a uma falha de um teste
--   competitivo (teste → falha → estudo → correção → antes/depois).
-- O enum `test_mode` não muda: o modo Competitivo reaproveita "runs".
-- ---------------------------------------------------------------------------

BEGIN;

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
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "test_conclusions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_id" uuid NOT NULL,
	"kind" text DEFAULT 'descoberta' NOT NULL,
	"body" text NOT NULL,
	"version_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "test_executions" ADD COLUMN IF NOT EXISTS "version_id" uuid;

CREATE TABLE IF NOT EXISTS "test_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_test_id" uuid NOT NULL,
	"to_test_id" uuid NOT NULL,
	"kind" text DEFAULT 'investiga' NOT NULL,
	"failure" text,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Constraints em blocos próprios: se a tabela já existia (rodada anterior ou
-- migração 0015), cada uma só é criada se ainda faltar.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_versions_test_id_tests_id_fk') THEN
    ALTER TABLE "test_versions"
      ADD CONSTRAINT "test_versions_test_id_tests_id_fk"
      FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_versions_created_by_users_id_fk') THEN
    ALTER TABLE "test_versions"
      ADD CONSTRAINT "test_versions_created_by_users_id_fk"
      FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_versions_test_number_unique') THEN
    ALTER TABLE "test_versions"
      ADD CONSTRAINT "test_versions_test_number_unique" UNIQUE ("test_id", "number");
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_conclusions_test_id_tests_id_fk') THEN
    ALTER TABLE "test_conclusions"
      ADD CONSTRAINT "test_conclusions_test_id_tests_id_fk"
      FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_conclusions_version_id_test_versions_id_fk') THEN
    ALTER TABLE "test_conclusions"
      ADD CONSTRAINT "test_conclusions_version_id_test_versions_id_fk"
      FOREIGN KEY ("version_id") REFERENCES "public"."test_versions"("id") ON DELETE set null ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_conclusions_created_by_users_id_fk') THEN
    ALTER TABLE "test_conclusions"
      ADD CONSTRAINT "test_conclusions_created_by_users_id_fk"
      FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_executions_version_id_test_versions_id_fk') THEN
    ALTER TABLE "test_executions"
      ADD CONSTRAINT "test_executions_version_id_test_versions_id_fk"
      FOREIGN KEY ("version_id") REFERENCES "public"."test_versions"("id") ON DELETE set null ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_links_from_test_id_tests_id_fk') THEN
    ALTER TABLE "test_links"
      ADD CONSTRAINT "test_links_from_test_id_tests_id_fk"
      FOREIGN KEY ("from_test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_links_to_test_id_tests_id_fk') THEN
    ALTER TABLE "test_links"
      ADD CONSTRAINT "test_links_to_test_id_tests_id_fk"
      FOREIGN KEY ("to_test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_links_created_by_users_id_fk') THEN
    ALTER TABLE "test_links"
      ADD CONSTRAINT "test_links_created_by_users_id_fk"
      FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_links_pair_unique') THEN
    ALTER TABLE "test_links"
      ADD CONSTRAINT "test_links_pair_unique" UNIQUE ("from_test_id", "to_test_id");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "test_versions_test_idx" ON "test_versions" USING btree ("test_id");
CREATE INDEX IF NOT EXISTS "test_conclusions_test_idx" ON "test_conclusions" USING btree ("test_id");
CREATE INDEX IF NOT EXISTS "test_executions_version_idx" ON "test_executions" USING btree ("version_id");
CREATE INDEX IF NOT EXISTS "test_links_from_idx" ON "test_links" USING btree ("from_test_id");
CREATE INDEX IF NOT EXISTS "test_links_to_idx" ON "test_links" USING btree ("to_test_id");

COMMIT;

-- ---------------------------------------------------------------------------
-- Conferência (opcional): 3 tabelas, a coluna nova e 11 constraints
-- (9 chaves estrangeiras + 2 unique).
-- ---------------------------------------------------------------------------
-- SELECT table_name FROM information_schema.tables
--   WHERE table_name IN ('test_versions', 'test_conclusions', 'test_links');
-- SELECT column_name, is_nullable FROM information_schema.columns
--   WHERE table_name = 'test_executions' AND column_name = 'version_id';
-- SELECT conname FROM pg_constraint
--   WHERE contype IN ('f', 'u')
--     AND (conname LIKE 'test_versions_%' OR conname LIKE 'test_conclusions_%' OR conname LIKE 'test_links_%'
--          OR conname = 'test_executions_version_id_test_versions_id_fk')
--   ORDER BY conname;

-- ---------------------------------------------------------------------------
-- Desfazer (só se precisar voltar a versão do app; apaga versões, conclusões e vínculos!)
-- ---------------------------------------------------------------------------
-- BEGIN;
-- ALTER TABLE "test_executions" DROP CONSTRAINT IF EXISTS "test_executions_version_id_test_versions_id_fk";
-- DROP INDEX IF EXISTS "test_executions_version_idx";
-- ALTER TABLE "test_executions" DROP COLUMN IF EXISTS "version_id";
-- DROP TABLE IF EXISTS "test_links";
-- DROP TABLE IF EXISTS "test_conclusions";
-- DROP TABLE IF EXISTS "test_versions";
-- COMMIT;
