-- Central de Segurança e Transparência: histórico da conta, aceite dos Termos,
-- autorização do responsável, denúncias, Stage Integrity, medidas e auditoria.
-- Rodar ANTES do deploy (`npm run db:migrate`). Pode rodar mais de uma vez.
-- Só cria tabelas novas: nada que existe é alterado.

CREATE TABLE IF NOT EXISTS "legal_acceptances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"version" text NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "account_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "account_guardians" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"guardian_name" text NOT NULL,
	"guardian_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"decision" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "safety_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"kind" text NOT NULL,
	"category" text NOT NULL,
	"reporter_id" text,
	"contact_email" text,
	"involves_minor" boolean DEFAULT false NOT NULL,
	"priority" text DEFAULT 'normal' NOT NULL,
	"page_url" text,
	"description" text NOT NULL,
	"snapshot" text,
	"subject_id" text,
	"related" text,
	"status" text DEFAULT 'open' NOT NULL,
	"outcome" text,
	"response" text,
	"due_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "integrity_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"category" text NOT NULL,
	"rule" text NOT NULL,
	"product" text NOT NULL,
	"resource_id" text,
	"resource_label" text,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"severity" text NOT NULL,
	"legit_chance" text NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "integrity_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "integrity_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"reviewer_id" text,
	"decision" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "account_measures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"scopes" text[] DEFAULT '{}'::text[] NOT NULL,
	"rule" text NOT NULL,
	"reason" text NOT NULL,
	"ends_at" timestamp with time zone,
	"decided_by" text,
	"revoked_at" timestamp with time zone,
	"revoked_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "trust_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" text NOT NULL,
	"action" text NOT NULL,
	"target" text,
	"subject_id" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "legal_acceptances" DROP CONSTRAINT IF EXISTS "legal_acceptances_user_id_fkey";
ALTER TABLE "legal_acceptances" ADD CONSTRAINT "legal_acceptances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "account_events" DROP CONSTRAINT IF EXISTS "account_events_user_id_fkey";
ALTER TABLE "account_events" ADD CONSTRAINT "account_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "account_guardians" DROP CONSTRAINT IF EXISTS "account_guardians_user_id_fkey";
ALTER TABLE "account_guardians" ADD CONSTRAINT "account_guardians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "safety_cases" DROP CONSTRAINT IF EXISTS "safety_cases_reporter_id_fkey";
ALTER TABLE "safety_cases" ADD CONSTRAINT "safety_cases_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "safety_cases" DROP CONSTRAINT IF EXISTS "safety_cases_subject_id_fkey";
ALTER TABLE "safety_cases" ADD CONSTRAINT "safety_cases_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "integrity_events" DROP CONSTRAINT IF EXISTS "integrity_events_user_id_fkey";
ALTER TABLE "integrity_events" ADD CONSTRAINT "integrity_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "integrity_responses" DROP CONSTRAINT IF EXISTS "integrity_responses_event_id_fkey";
ALTER TABLE "integrity_responses" ADD CONSTRAINT "integrity_responses_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "integrity_events"("id") ON DELETE CASCADE;

ALTER TABLE "integrity_decisions" DROP CONSTRAINT IF EXISTS "integrity_decisions_event_id_fkey";
ALTER TABLE "integrity_decisions" ADD CONSTRAINT "integrity_decisions_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "integrity_events"("id") ON DELETE CASCADE;

ALTER TABLE "integrity_decisions" DROP CONSTRAINT IF EXISTS "integrity_decisions_reviewer_id_fkey";
ALTER TABLE "integrity_decisions" ADD CONSTRAINT "integrity_decisions_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "account_measures" DROP CONSTRAINT IF EXISTS "account_measures_user_id_fkey";
ALTER TABLE "account_measures" ADD CONSTRAINT "account_measures_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "account_measures" DROP CONSTRAINT IF EXISTS "account_measures_decided_by_fkey";
ALTER TABLE "account_measures" ADD CONSTRAINT "account_measures_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "account_measures" DROP CONSTRAINT IF EXISTS "account_measures_revoked_by_fkey";
ALTER TABLE "account_measures" ADD CONSTRAINT "account_measures_revoked_by_fkey" FOREIGN KEY ("revoked_by") REFERENCES "users"("id") ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "legal_acceptances_user_version_unique" ON "legal_acceptances" USING btree ("user_id","version");

CREATE INDEX IF NOT EXISTS "account_events_user_idx" ON "account_events" USING btree ("user_id","created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "account_guardians_token_unique" ON "account_guardians" USING btree ("token_hash");

CREATE INDEX IF NOT EXISTS "account_guardians_user_idx" ON "account_guardians" USING btree ("user_id","created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "safety_cases_code_unique" ON "safety_cases" USING btree ("code");

CREATE INDEX IF NOT EXISTS "safety_cases_queue_idx" ON "safety_cases" USING btree ("status","priority","created_at");

CREATE INDEX IF NOT EXISTS "safety_cases_reporter_idx" ON "safety_cases" USING btree ("reporter_id","created_at");

CREATE INDEX IF NOT EXISTS "integrity_events_user_idx" ON "integrity_events" USING btree ("user_id","created_at");

CREATE INDEX IF NOT EXISTS "integrity_events_status_idx" ON "integrity_events" USING btree ("status","created_at");

CREATE INDEX IF NOT EXISTS "integrity_responses_event_idx" ON "integrity_responses" USING btree ("event_id","created_at");

CREATE INDEX IF NOT EXISTS "integrity_decisions_event_idx" ON "integrity_decisions" USING btree ("event_id","created_at");

CREATE INDEX IF NOT EXISTS "account_measures_user_idx" ON "account_measures" USING btree ("user_id","created_at");

CREATE INDEX IF NOT EXISTS "trust_audit_log_created_idx" ON "trust_audit_log" USING btree ("created_at");

CREATE INDEX IF NOT EXISTS "trust_audit_log_target_idx" ON "trust_audit_log" USING btree ("target");

-- Quem já aceitou os Termos entra no histórico com a versão e a data que temos.
INSERT INTO "legal_acceptances" ("user_id", "version", "accepted_at")
	SELECT "id", "legal_version", coalesce("legal_accepted_at", now()) FROM "users" WHERE "legal_version" IS NOT NULL
	ON CONFLICT ("user_id", "version") DO NOTHING;

-- Auditoria só de inclusão: nem a equipe do RoboStage muda ou apaga. Duas
-- exceções: trocar o id de quem excluiu a conta por "Desconhecido" e apagar o
-- que passou de 5 anos (prazo da Política de Privacidade).
CREATE OR REPLACE FUNCTION "robostage_so_inclusao"() RETURNS trigger LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'pg_temp' AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		IF OLD."created_at" < now() - interval '5 years' THEN RETURN OLD; END IF;
	ELSIF TG_OP = 'UPDATE' THEN
		IF to_jsonb(NEW) - 'actor_id' - 'subject_id' = to_jsonb(OLD) - 'actor_id' - 'subject_id'
			AND NEW."actor_id" IN (OLD."actor_id", 'deleted_user')
			AND (NEW."subject_id" IS NOT DISTINCT FROM OLD."subject_id" OR NEW."subject_id" = 'deleted_user')
		THEN RETURN NEW; END IF;
	END IF;
	RAISE EXCEPTION 'o registro de auditoria só aceita inclusões' USING ERRCODE = 'check_violation';
END $$;
DROP TRIGGER IF EXISTS "trust_audit_log_trava" ON "trust_audit_log";
CREATE TRIGGER "trust_audit_log_trava" BEFORE UPDATE OR DELETE ON "trust_audit_log"
	FOR EACH ROW EXECUTE FUNCTION "robostage_so_inclusao"();
DROP TRIGGER IF EXISTS "trust_audit_log_trava_tudo" ON "trust_audit_log";
CREATE TRIGGER "trust_audit_log_trava_tudo" BEFORE TRUNCATE ON "trust_audit_log"
	FOR EACH STATEMENT EXECUTE FUNCTION "robostage_so_inclusao"();

-- Stage Integrity: o que disparou o alerta e as explicações ficam como estavam (Termos, 8.1).
CREATE OR REPLACE FUNCTION "robostage_original_preservado"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'o registro original não pode ser alterado' USING ERRCODE = 'check_violation';
END $$;
DROP TRIGGER IF EXISTS "integrity_responses_trava" ON "integrity_responses";
CREATE TRIGGER "integrity_responses_trava" BEFORE UPDATE ON "integrity_responses"
	FOR EACH ROW EXECUTE FUNCTION "robostage_original_preservado"();
DROP TRIGGER IF EXISTS "integrity_events_trava" ON "integrity_events";
CREATE TRIGGER "integrity_events_trava" BEFORE UPDATE ON "integrity_events"
	FOR EACH ROW WHEN (OLD."evidence" IS DISTINCT FROM NEW."evidence" OR OLD."rule" <> NEW."rule"
		OR OLD."category" <> NEW."category" OR OLD."severity" <> NEW."severity" OR OLD."created_at" <> NEW."created_at")
	EXECUTE FUNCTION "robostage_original_preservado"();
