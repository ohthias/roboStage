-- Tipos de conta (Fase 4): conta Professor, opção "Criar provas e simulados" e
-- troca única para Professor. Rodar ANTES do deploy.
--
-- Só acrescenta: nada é apagado nem reescrito. Pode rodar mais de uma vez.
-- `ADD VALUE` não pode ser usado na mesma transação em que é criado; este
-- arquivo só cria o valor.

ALTER TYPE "persona_type" ADD VALUE IF NOT EXISTS 'professor';

-- Técnico/mentor: criar provas começa desligado.
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "exams_enabled" boolean DEFAULT false NOT NULL;

-- Depois das 48 h, cada conta pode virar Professor uma vez e voltar em 48 h.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "persona_switched_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "persona_previous" "persona_type";
