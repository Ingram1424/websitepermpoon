ALTER TABLE "User" ADD COLUMN "customerId" TEXT;

CREATE TABLE "ProjectMember" (
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("userId", "projectId")
);

CREATE INDEX "ProjectMember_projectId_idx" ON "ProjectMember"("projectId");

ALTER TABLE "User"
    ADD CONSTRAINT "User_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProjectMember"
    ADD CONSTRAINT "ProjectMember_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProjectMember"
    ADD CONSTRAINT "ProjectMember_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "User" SET "role" = 'pe' WHERE "role" = 'staff';

INSERT INTO "ProjectMember" ("userId", "projectId")
SELECT DISTINCT u."id", d."projectId"
FROM "User" u
JOIN "Document" d
  ON d."projectId" IS NOT NULL
 AND (d."createdById" = u."id" OR d."updatedById" = u."id")
WHERE u."role" = 'pe';
