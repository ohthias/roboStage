ALTER TABLE "tests" ADD COLUMN IF NOT EXISTS "completed_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN IF NOT EXISTS "reopened_at" timestamptz;
--> statement-breakpoint
UPDATE "tests"
SET "completed_at" = "updated_at"
WHERE "completed_at" IS NULL
  AND lower("status") LIKE 'conclu%';
