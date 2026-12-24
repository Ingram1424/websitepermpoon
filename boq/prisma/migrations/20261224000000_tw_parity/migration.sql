-- Additive-only, idempotent migration (safe on databases that already have some of these columns).
-- AlterTable
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "encryptedPassword" TEXT;

-- AlterTable
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "internalNotes" TEXT;
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "internalReferenceImages" TEXT;
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "returnReason" TEXT;
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "returnedAt" TIMESTAMP(3);
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "returnedByName" TEXT;

-- AlterTable
ALTER TABLE "DocumentRevision" ADD COLUMN IF NOT EXISTS "overheadType" TEXT NOT NULL DEFAULT 'PERCENT';

-- AlterTable
ALTER TABLE "BoqCategory" ADD COLUMN IF NOT EXISTS "itemCode" TEXT;

-- AlterTable
ALTER TABLE "BoqItem" ADD COLUMN IF NOT EXISTS "itemCode" TEXT;
