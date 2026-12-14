-- Additive column for multiple reference attachments per revision (preserves existing data)
ALTER TABLE "DocumentRevision" ADD COLUMN IF NOT EXISTS "attachmentsJson" TEXT;
