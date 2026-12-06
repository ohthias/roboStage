-- ---------------------------------------------------------------------------
-- QuickScout — inserção manual (equivale a drizzle/0014_quickscout.sql).
-- Pode rodar mais de uma vez. Rodar no SQL Editor do Neon (ou psql).
-- ---------------------------------------------------------------------------

BEGIN;

CREATE TABLE IF NOT EXISTS "quickscout_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"season" integer NOT NULL,
	"event_code" text,
	"resource" text NOT NULL,
	"payload" jsonb,
	"last_modified" text,
	"fetched_at" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"unchanged_count" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'ok' NOT NULL,
	"lease_until" timestamp with time zone,
	"refresh_requested_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "quickscout_cache_event_idx" ON "quickscout_cache" USING btree ("season","event_code");
CREATE TABLE IF NOT EXISTS "quickscout_rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS "quickscout_geocodes" (
	"query_key" text PRIMARY KEY NOT NULL,
	"lat" real,
	"lng" real,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);


COMMIT;
