-- Campos de evento na tabela `news` do NECTA (Supabase). Não é migração do RoboStage.
-- Pode rodar mais de uma vez. Quem preenche cada campo: ver editor.md.
ALTER TABLE "news"
  ADD COLUMN IF NOT EXISTS event_start date,
  ADD COLUMN IF NOT EXISTS event_start_time time,
  ADD COLUMN IF NOT EXISTS event_end date,
  ADD COLUMN IF NOT EXISTS event_end_time time,
  ADD COLUMN IF NOT EXISTS event_all_day boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS event_league text,
  ADD COLUMN IF NOT EXISTS event_modality text,
  ADD COLUMN IF NOT EXISTS event_type text,
  ADD COLUMN IF NOT EXISTS event_stage text,
  ADD COLUMN IF NOT EXISTS event_format text,
  ADD COLUMN IF NOT EXISTS event_city text,
  ADD COLUMN IF NOT EXISTS event_uf text,
  ADD COLUMN IF NOT EXISTS event_venue text,
  ADD COLUMN IF NOT EXISTS event_url text,
  ADD COLUMN IF NOT EXISTS event_registration_deadline date,
  ADD COLUMN IF NOT EXISTS event_status text;

CREATE INDEX IF NOT EXISTS news_event_start_idx ON "news" (event_start) WHERE event_start IS NOT NULL;
