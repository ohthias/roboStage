-- Equivalente a drizzle/0018_dashboard_tour.sql (db/schema/user-preferences.ts).
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "dashboard_tour_version" text;
