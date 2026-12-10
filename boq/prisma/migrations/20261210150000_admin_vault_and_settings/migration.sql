ALTER TABLE "User" ADD COLUMN "encryptedPassword" TEXT;

ALTER TABLE "CompanySettings" ADD COLUMN "signatureUrl" TEXT;
ALTER TABLE "CompanySettings" ADD COLUMN "approverName" TEXT;
