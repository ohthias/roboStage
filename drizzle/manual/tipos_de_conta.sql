-- Equivalente a drizzle/0023_tipos_de_conta.sql (db/schema/users.ts, enums.ts e user-preferences.ts).
ALTER TYPE "persona_type" ADD VALUE IF NOT EXISTS 'professor';
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "exams_enabled" boolean DEFAULT false NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "persona_switched_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "persona_previous" "persona_type";
