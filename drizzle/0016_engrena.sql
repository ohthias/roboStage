-- Engrena (evolução do Stagebook) · Etapas 1–3.
--
-- Só acrescenta (nada é apagado, renomeado ou reescrito). Tabelas, ids e
-- relações do Stagebook (documents, folders, boards, calendar_events,
-- milestones…) continuam exatamente como estão. Pode rodar mais de uma vez.
--
-- - engrena_projects / engrena_project_members: projetos integrados;
-- - engrena_links: Trama (vínculos entre recursos, inclusive projeto → recurso);
-- - engrena_recent_items: "Continue de onde parou" da Bancada;
-- - user_preferences.bancada_layout: ordem e widgets ocultos da Bancada.
CREATE TABLE IF NOT EXISTS "engrena_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"icon" text,
	"cover" text,
	"color" text,
	"modality" text DEFAULT 'geral' NOT NULL,
	"season" text,
	"status" text DEFAULT 'ativo' NOT NULL,
	"objectives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"template" text,
	"position" double precision DEFAULT 0 NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_projects_ownership_xor" CHECK (("user_id" is not null and "team_id" is null) or ("user_id" is null and "team_id" is not null)),
	CONSTRAINT "engrena_projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade,
	CONSTRAINT "engrena_projects_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_projects_user_idx" ON "engrena_projects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_projects_team_idx" ON "engrena_projects" USING btree ("team_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_project_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'participante' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."engrena_projects"("id") ON DELETE cascade,
	CONSTRAINT "engrena_project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "engrena_project_members_unique" ON "engrena_project_members" USING btree ("project_id","user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_project_members_user_idx" ON "engrena_project_members" USING btree ("user_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"team_id" uuid,
	"source_kind" text NOT NULL,
	"source_id" uuid NOT NULL,
	"target_kind" text NOT NULL,
	"target_id" uuid NOT NULL,
	"relation" text DEFAULT 'relacionado' NOT NULL,
	"note" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_links_ownership_xor" CHECK (("user_id" is not null and "team_id" is null) or ("user_id" is null and "team_id" is not null)),
	CONSTRAINT "engrena_links_not_self" CHECK (not ("source_kind" = "target_kind" and "source_id" = "target_id")),
	CONSTRAINT "engrena_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade,
	CONSTRAINT "engrena_links_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "engrena_links_pair_relation_unique" ON "engrena_links" USING btree ("source_kind","source_id","target_kind","target_id","relation");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_links_source_idx" ON "engrena_links" USING btree ("source_kind","source_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_links_target_idx" ON "engrena_links" USING btree ("target_kind","target_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_links_user_idx" ON "engrena_links" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_links_team_idx" ON "engrena_links" USING btree ("team_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "engrena_recent_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"team_id" uuid,
	"kind" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"visited_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engrena_recent_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade,
	CONSTRAINT "engrena_recent_items_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "engrena_recent_items_user_resource_unique" ON "engrena_recent_items" USING btree ("user_id","kind","resource_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engrena_recent_items_user_team_visited_idx" ON "engrena_recent_items" USING btree ("user_id","team_id","visited_at");--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "bancada_layout" jsonb;
