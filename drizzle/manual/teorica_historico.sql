-- OBR Teórica (Fase 5): histórico dos testes de quem tem login. Rodar ANTES do deploy.
-- Só acrescenta. Pode rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS "quiz_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"level" integer NOT NULL,
	"mode" text NOT NULL,
	"mock_id" text,
	"correct" integer NOT NULL,
	"total" integer NOT NULL,
	"by_theme" jsonb NOT NULL,
	"wrong" jsonb NOT NULL,
	"seconds" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "quiz_attempts_user_idx" ON "quiz_attempts" ("user_id", "created_at");
