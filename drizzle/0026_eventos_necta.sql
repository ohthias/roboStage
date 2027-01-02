-- Eventos do NECTA no calendário do painel (Fase 7). Rodar ANTES do deploy.
-- Só acrescenta colunas opcionais. Pode rodar mais de uma vez.
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "necta_slug" text;
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "necta_snapshot" jsonb;
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "necta_notified" text;
-- Um compromisso por evento em cada espaço (nulos não contam).
CREATE UNIQUE INDEX IF NOT EXISTS "calendar_events_necta_user_key" ON "calendar_events" ("user_id", "necta_slug");
CREATE UNIQUE INDEX IF NOT EXISTS "calendar_events_necta_team_key" ON "calendar_events" ("team_id", "necta_slug");
