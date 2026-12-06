ALTER TABLE "chapter_segments"
ADD COLUMN "localCandidate" TEXT,
ADD COLUMN "geminiCandidate" TEXT,
ADD COLUMN "qualityScore" DOUBLE PRECISION,
ADD COLUMN "qualityDetails" JSONB,
ADD COLUMN "translationSource" TEXT;
