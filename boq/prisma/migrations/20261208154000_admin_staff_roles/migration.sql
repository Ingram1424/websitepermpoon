UPDATE "User"
SET "role" = 'staff'
WHERE "role" IN ('pm', 'accounting', 'pe', 'tech', 'customer');

ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'staff';
