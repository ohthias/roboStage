-- Engrena · Etapas 4–6: Acervo, decisões, ciclos, colaboração, Kanban e Calendário.
--
-- Só acrescenta (nada é apagado ou reescrito). Pode rodar mais de uma vez.
-- - engrena_assets: arquivos do Acervo (R2); fotos/Studio seguem no QuickBrick;
-- - engrena_decisions, engrena_cycles: registros de decisão e ciclos;
-- - engrena_comments, engrena_review_requests: comentários e pedidos de revisão;
-- - board_card_subtasks / _dependencies / _history e colunas novas em board_cards e boards;
-- - calendar_categories, calendar_reminders_sent e colunas novas em calendar_events;
-- - user_preferences.notification_prefs: tipos de notificação silenciados.
CREATE TABLE IF NOT EXISTS "engrena_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"object_key" text NOT NULL,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	"category" text DEFAULT 'outro' NOT NULL,
	"title" text,
	"description" text,
	"season" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_assets_ownership_xor" CHECK (("engrena_assets"."user_id" is not null and "engrena_assets"."team_id" is null) or ("engrena_assets"."user_id" is null and "engrena_assets"."team_id" is not null))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"title" text NOT NULL,
	"status" text DEFAULT 'decidida' NOT NULL,
	"context" text,
	"problem" text,
	"alternatives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"decision" text,
	"justification" text,
	"evidence" text,
	"participants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"decided_on" date,
	"created_by" text NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_decisions_ownership_xor" CHECK (("engrena_decisions"."user_id" is not null and "engrena_decisions"."team_id" is null) or ("engrena_decisions"."user_id" is null and "engrena_decisions"."team_id" is not null))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"name" text NOT NULL,
	"goal" text,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"status" text DEFAULT 'planejado' NOT NULL,
	"retrospective" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_cycles_ownership_xor" CHECK (("engrena_cycles"."user_id" is not null and "engrena_cycles"."team_id" is null) or ("engrena_cycles"."user_id" is null and "engrena_cycles"."team_id" is not null)),
	CONSTRAINT "engrena_cycles_dates" CHECK ("engrena_cycles"."ends_on" >= "engrena_cycles"."starts_on")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"resource_kind" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"body" text NOT NULL,
	"mentions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "engrena_comments_ownership_xor" CHECK (("engrena_comments"."user_id" is not null and "engrena_comments"."team_id" is null) or ("engrena_comments"."user_id" is null and "engrena_comments"."team_id" is not null))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_review_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"resource_kind" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"reviewer_id" text NOT NULL,
	"message" text,
	"status" text DEFAULT 'pendente' NOT NULL,
	"response" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone,
	CONSTRAINT "engrena_review_requests_ownership_xor" CHECK (("engrena_review_requests"."user_id" is not null and "engrena_review_requests"."team_id" is null) or ("engrena_review_requests"."user_id" is null and "engrena_review_requests"."team_id" is not null))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "board_card_subtasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"card_id" uuid NOT NULL,
	"title" text NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"position" double precision DEFAULT 0 NOT NULL,
	"done_at" timestamp with time zone,
	"done_by" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "board_card_dependencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"card_id" uuid NOT NULL,
	"depends_on_id" uuid NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "board_card_dependencies_not_self" CHECK ("board_card_dependencies"."card_id" <> "board_card_dependencies"."depends_on_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "board_card_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"card_id" uuid NOT NULL,
	"board_id" uuid NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "calendar_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"name" text NOT NULL,
	"color" text DEFAULT '#82927D' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_categories_ownership_xor" CHECK (("calendar_categories"."user_id" is not null and "calendar_categories"."team_id" is null) or ("calendar_categories"."user_id" is null and "calendar_categories"."team_id" is not null))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "calendar_reminders_sent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"occurrence_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "start_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "estimate" double precision;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "recurrence" jsonb;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "board_cards" ADD COLUMN IF NOT EXISTS "recurrence_source_id" uuid;
--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "recurrence" jsonb;
--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "reminder_minutes" integer;
--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "category_id" uuid;
--> statement-breakpoint
ALTER TABLE "boards" ADD COLUMN IF NOT EXISTS "custom_fields" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "notification_prefs" jsonb;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_assets" ADD CONSTRAINT "engrena_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_assets" ADD CONSTRAINT "engrena_assets_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_decisions" ADD CONSTRAINT "engrena_decisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_decisions" ADD CONSTRAINT "engrena_decisions_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_cycles" ADD CONSTRAINT "engrena_cycles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_cycles" ADD CONSTRAINT "engrena_cycles_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_comments" ADD CONSTRAINT "engrena_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_comments" ADD CONSTRAINT "engrena_comments_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_review_requests" ADD CONSTRAINT "engrena_review_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_review_requests" ADD CONSTRAINT "engrena_review_requests_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "engrena_review_requests" ADD CONSTRAINT "engrena_review_requests_reviewer_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "board_card_subtasks" ADD CONSTRAINT "board_card_subtasks_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."board_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "board_card_dependencies" ADD CONSTRAINT "board_card_dependencies_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."board_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "board_card_dependencies" ADD CONSTRAINT "board_card_dependencies_depends_on_id_fkey" FOREIGN KEY ("depends_on_id") REFERENCES "public"."board_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "board_card_history" ADD CONSTRAINT "board_card_history_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."board_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "board_card_history" ADD CONSTRAINT "board_card_history_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "calendar_categories" ADD CONSTRAINT "calendar_categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "calendar_categories" ADD CONSTRAINT "calendar_categories_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "calendar_reminders_sent" ADD CONSTRAINT "calendar_reminders_sent_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "calendar_reminders_sent" ADD CONSTRAINT "calendar_reminders_sent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_assets_user_idx" ON "engrena_assets" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_assets_team_idx" ON "engrena_assets" USING btree ("team_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "engrena_assets_object_key_unique" ON "engrena_assets" USING btree ("object_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_decisions_user_idx" ON "engrena_decisions" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_decisions_team_idx" ON "engrena_decisions" USING btree ("team_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_cycles_user_idx" ON "engrena_cycles" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_cycles_team_idx" ON "engrena_cycles" USING btree ("team_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_comments_user_idx" ON "engrena_comments" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_comments_team_idx" ON "engrena_comments" USING btree ("team_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_comments_resource_idx" ON "engrena_comments" USING btree ("resource_kind","resource_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_review_requests_user_idx" ON "engrena_review_requests" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_review_requests_team_idx" ON "engrena_review_requests" USING btree ("team_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_review_requests_reviewer_idx" ON "engrena_review_requests" USING btree ("reviewer_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_review_requests_resource_idx" ON "engrena_review_requests" USING btree ("resource_kind","resource_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "board_card_subtasks_card_idx" ON "board_card_subtasks" USING btree ("card_id","position");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "board_card_dependencies_unique" ON "board_card_dependencies" USING btree ("card_id","depends_on_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "board_card_dependencies_depends_idx" ON "board_card_dependencies" USING btree ("depends_on_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "board_card_history_card_idx" ON "board_card_history" USING btree ("card_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calendar_categories_user_idx" ON "calendar_categories" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calendar_categories_team_idx" ON "calendar_categories" USING btree ("team_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "calendar_reminders_sent_unique" ON "calendar_reminders_sent" USING btree ("event_id","user_id","occurrence_at");
