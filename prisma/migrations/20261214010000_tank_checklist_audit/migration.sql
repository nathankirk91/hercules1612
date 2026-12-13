-- Checklist PWA: tank limits, reading note/photo, and edit audit trail.

ALTER TABLE "tanks"
  ADD COLUMN IF NOT EXISTS "low_limit_kg" INTEGER,
  ADD COLUMN IF NOT EXISTS "high_limit_kg" INTEGER;

ALTER TABLE "tank_level_readings"
  ADD COLUMN IF NOT EXISTS "note" TEXT,
  ADD COLUMN IF NOT EXISTS "photo_data_url" TEXT;

CREATE TABLE IF NOT EXISTS "tank_level_reading_audits" (
  "id" TEXT NOT NULL,
  "reading_id" TEXT,
  "tank_id" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "edited_by_id" TEXT,
  "edited_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "old_level_kg" INTEGER,
  "new_level_kg" INTEGER NOT NULL,
  "old_note" TEXT,
  "new_note" TEXT,
  CONSTRAINT "tank_level_reading_audits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "tank_level_reading_audits_day_idx"
  ON "tank_level_reading_audits"("day");
CREATE INDEX IF NOT EXISTS "tank_level_reading_audits_tank_id_day_idx"
  ON "tank_level_reading_audits"("tank_id", "day");
CREATE INDEX IF NOT EXISTS "tank_level_reading_audits_reading_id_idx"
  ON "tank_level_reading_audits"("reading_id");

DO $$ BEGIN
  ALTER TABLE "tank_level_reading_audits"
    ADD CONSTRAINT "tank_level_reading_audits_reading_id_fkey"
    FOREIGN KEY ("reading_id") REFERENCES "tank_level_readings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "tank_level_reading_audits"
    ADD CONSTRAINT "tank_level_reading_audits_tank_id_fkey"
    FOREIGN KEY ("tank_id") REFERENCES "tanks"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "tank_level_reading_audits"
    ADD CONSTRAINT "tank_level_reading_audits_edited_by_id_fkey"
    FOREIGN KEY ("edited_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
