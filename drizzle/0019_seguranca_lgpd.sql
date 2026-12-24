-- Segurança e LGPD: exclusão de conta, faixa de idade, aceite dos Termos e
-- autorização do responsável. Rodar ANTES do deploy.
--
-- Pode rodar mais de uma vez. Nenhum dado de equipe é apagado.

-- 1. Quem excluiu a conta: registro único que assina o que ficou nas equipes.
INSERT INTO "users" ("id", "email", "name") VALUES ('deleted_user', '', 'Desconhecido')
ON CONFLICT ("id") DO NOTHING;

-- 2. Apagar quem criou a equipe apagava a equipe (cascade).
ALTER TABLE "teams" ALTER COLUMN "created_by" SET DEFAULT 'deleted_user';
ALTER TABLE "teams" DROP CONSTRAINT IF EXISTS "teams_created_by_fkey";
ALTER TABLE "teams" ADD CONSTRAINT "teams_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET DEFAULT;

-- 3. Quem criou uma sessão de treino não conseguia ser apagado (no action).
ALTER TABLE "training_sessions" ALTER COLUMN "created_by" SET DEFAULT 'deleted_user';
ALTER TABLE "training_sessions" DROP CONSTRAINT IF EXISTS "training_sessions_created_by_users_id_fk";
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET DEFAULT;

-- 4. Faixa de idade e aceite dos textos legais. Null = pergunta no próximo acesso ao painel.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "age_band" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "legal_version" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "legal_accepted_at" timestamp with time zone;

-- 5. Pedidos de autorização ao responsável (Faz Parte).
CREATE TABLE IF NOT EXISTS "eet_guardian_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"guardian_name" text NOT NULL,
	"guardian_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"decision" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "eet_guardian_requests_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "eet_stories"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "eet_guardian_requests_token_unique" ON "eet_guardian_requests" ("token_hash");
CREATE INDEX IF NOT EXISTS "eet_guardian_requests_story_idx" ON "eet_guardian_requests" ("story_id");

-- 6. Antes, o próprio menor marcava a autorização. Relatos ainda não publicados
-- voltam a depender do responsável; os publicados precisam de revisão manual.
UPDATE "eet_stories" s SET "guardian_consent_at" = NULL
WHERE s."is_minor" AND s."guardian_consent_at" IS NOT NULL AND s."status" <> 'published'
  AND NOT EXISTS (SELECT 1 FROM "eet_guardian_requests" g WHERE g."story_id" = s."id" AND g."decision" = 'approved');
