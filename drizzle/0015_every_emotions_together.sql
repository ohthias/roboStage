-- Faz Parte: relatos (com moderação), histórico, pedidos de correção/remoção
-- e reflexões privadas da "Pausa para sentir". Pode rodar mais de uma vez.
DO $$ BEGIN
	CREATE TYPE "public"."eet_story_status" AS ENUM('draft', 'pending', 'in_review', 'approved', 'published', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eet_reflections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"prompt_key" text,
	"feelings" text[] DEFAULT '{}'::text[] NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eet_stories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" text NOT NULL,
	"slug" text,
	"title" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"display_name" text,
	"anonymous" boolean DEFAULT false NOT NULL,
	"role" text DEFAULT 'competidor' NOT NULL,
	"role_other" text,
	"team" text,
	"modality" text,
	"season" text,
	"theme" text DEFAULT 'aprendizados-para-vida' NOT NULL,
	"cover_key" text,
	"cover_alt" text,
	"status" "eet_story_status" DEFAULT 'draft' NOT NULL,
	"consent_at" timestamp with time zone,
	"third_party_ack" boolean DEFAULT false NOT NULL,
	"is_minor" boolean DEFAULT false NOT NULL,
	"guardian_name" text,
	"guardian_consent_at" timestamp with time zone,
	"rejection_reason" text,
	"moderator_note" text,
	"edited_by_moderation" boolean DEFAULT false NOT NULL,
	"reviewer_id" text,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"removal_requested_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eet_story_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eet_story_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"requester_id" text NOT NULL,
	"kind" text NOT NULL,
	"message" text,
	"status" text DEFAULT 'open' NOT NULL,
	"response" text,
	"resolved_by" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_reflections" ADD CONSTRAINT "eet_reflections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_stories" ADD CONSTRAINT "eet_stories_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_stories" ADD CONSTRAINT "eet_stories_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_story_events" ADD CONSTRAINT "eet_story_events_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."eet_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_story_events" ADD CONSTRAINT "eet_story_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_story_requests" ADD CONSTRAINT "eet_story_requests_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."eet_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_story_requests" ADD CONSTRAINT "eet_story_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "eet_story_requests" ADD CONSTRAINT "eet_story_requests_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_reflections_user_idx" ON "eet_reflections" USING btree ("user_id","updated_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "eet_stories_slug_unique" ON "eet_stories" USING btree ("slug") WHERE "eet_stories"."slug" is not null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_stories_author_idx" ON "eet_stories" USING btree ("author_id","updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_stories_status_idx" ON "eet_stories" USING btree ("status","updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_stories_public_idx" ON "eet_stories" USING btree ("theme","published_at") WHERE "eet_stories"."status" = 'published';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_story_events_story_idx" ON "eet_story_events" USING btree ("story_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_story_requests_story_idx" ON "eet_story_requests" USING btree ("story_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eet_story_requests_open_idx" ON "eet_story_requests" USING btree ("status","created_at");
