-- Additive columns for Excel-like cell/row/header styling (preserves existing data)
ALTER TABLE "DocumentRevision" ADD COLUMN IF NOT EXISTS "tableStyleJson" TEXT;
ALTER TABLE "BoqCategory" ADD COLUMN IF NOT EXISTS "styleJson" TEXT;
ALTER TABLE "BoqItem" ADD COLUMN IF NOT EXISTS "styleJson" TEXT;
