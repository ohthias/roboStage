-- Sala da equipe: robô, programa e arena compartilhados. Rodar ANTES do deploy.
-- Só acrescenta. Pode rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS "robot_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"robot" jsonb,
	"program" jsonb,
	"arena" jsonb,
	"robot_rev" integer DEFAULT 0 NOT NULL,
	"program_rev" integer DEFAULT 0 NOT NULL,
	"arena_rev" integer DEFAULT 0 NOT NULL,
	"seats" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by" text DEFAULT 'deleted_user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "robot_rooms_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE,
	CONSTRAINT "robot_rooms_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET DEFAULT
);
CREATE INDEX IF NOT EXISTS "robot_rooms_team_idx" ON "robot_rooms" ("team_id", "updated_at");
