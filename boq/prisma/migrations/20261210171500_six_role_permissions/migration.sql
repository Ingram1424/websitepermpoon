UPDATE "User"
SET "role" = 'pe'
WHERE "role" = 'staff';

ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'pe';
