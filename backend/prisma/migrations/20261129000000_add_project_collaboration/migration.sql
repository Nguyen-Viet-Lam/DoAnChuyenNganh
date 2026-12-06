CREATE TYPE "NovelVisibility" AS ENUM ('PRIVATE', 'TEAM', 'PUBLIC');
CREATE TYPE "ProjectRole" AS ENUM ('EDITOR', 'REVIEWER', 'VIEWER');

ALTER TABLE "novels"
ADD COLUMN "visibility" "NovelVisibility" NOT NULL DEFAULT 'PRIVATE';

CREATE TABLE "project_members" (
    "id" TEXT NOT NULL,
    "novelId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "ProjectRole" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_members_novelId_userId_key" ON "project_members"("novelId", "userId");
CREATE INDEX "project_members_userId_role_idx" ON "project_members"("userId", "role");

ALTER TABLE "project_members"
ADD CONSTRAINT "project_members_novelId_fkey" FOREIGN KEY ("novelId") REFERENCES "novels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_members"
ADD CONSTRAINT "project_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
