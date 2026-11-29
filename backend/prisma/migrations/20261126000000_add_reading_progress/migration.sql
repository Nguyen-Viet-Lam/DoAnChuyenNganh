CREATE TABLE "reading_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "novelId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "progressPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reading_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "reading_progress_userId_novelId_key"
ON "reading_progress"("userId", "novelId");

CREATE INDEX "reading_progress_userId_updatedAt_idx"
ON "reading_progress"("userId", "updatedAt");

ALTER TABLE "reading_progress"
ADD CONSTRAINT "reading_progress_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reading_progress"
ADD CONSTRAINT "reading_progress_novelId_fkey"
FOREIGN KEY ("novelId") REFERENCES "novels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reading_progress"
ADD CONSTRAINT "reading_progress_chapterId_fkey"
FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
