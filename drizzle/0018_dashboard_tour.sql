-- Tour do painel (driver.js): guarda a última versão vista por usuário.
--
-- Só acrescenta (nada é apagado ou reescrito). Pode rodar mais de uma vez.
-- - user_preferences.dashboard_tour_version: null = nunca viu o tour.
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "dashboard_tour_version" text;
