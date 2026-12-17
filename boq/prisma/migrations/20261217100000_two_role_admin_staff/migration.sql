-- Consolidate roles to Admin + Staff; convert any legacy non-admin roles cleanly to staff.
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'staff';
UPDATE "User" SET "role" = 'staff', "customerId" = NULL WHERE "role" <> 'admin';
