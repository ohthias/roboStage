-- Colunas que o schema usa e que só existiam em `drizzle/manual/`: um banco
-- criado por `npm run db:migrate` ficava sem elas e o painel não abria.
-- Em produção já existem, então aqui não muda nada.
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "email_product_updates" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "completed_by" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "board_cards_completed_at_idx" ON "board_cards" ("completed_at");
