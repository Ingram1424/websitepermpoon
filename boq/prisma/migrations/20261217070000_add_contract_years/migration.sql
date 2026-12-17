-- Additive column for multi-year contract multiplier (preserves existing data)
ALTER TABLE "DocumentRevision" ADD COLUMN IF NOT EXISTS "contractYears" INTEGER NOT NULL DEFAULT 1;
