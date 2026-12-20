-- CreateEnum
CREATE TYPE "ModerationTargetType" AS ENUM ('USER', 'NOVEL');

-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('LOCK_USER', 'UNLOCK_USER', 'SUSPEND_NOVEL', 'RESTORE_NOVEL');

-- AlterTable
ALTER TABLE "novels"
ADD COLUMN "isSuspended" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "suspendedReason" TEXT,
ADD COLUMN "suspendedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "moderation_logs" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "targetType" "ModerationTargetType" NOT NULL,
    "action" "ModerationAction" NOT NULL,
    "targetUserId" TEXT,
    "targetNovelId" TEXT,
    "targetLabel" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "notifiedEmail" TEXT,
    "emailDelivered" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "moderation_logs_createdAt_idx" ON "moderation_logs"("createdAt");

-- CreateIndex
CREATE INDEX "moderation_logs_targetType_createdAt_idx" ON "moderation_logs"("targetType", "createdAt");

-- CreateIndex
CREATE INDEX "moderation_logs_targetNovelId_idx" ON "moderation_logs"("targetNovelId");

-- CreateIndex
CREATE INDEX "moderation_logs_targetUserId_idx" ON "moderation_logs"("targetUserId");

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_targetNovelId_fkey" FOREIGN KEY ("targetNovelId") REFERENCES "novels"("id") ON DELETE SET NULL ON UPDATE CASCADE;
