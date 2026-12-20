const prisma = require('../config/database');
const { prepareTranslatedText } = require('../utils/textNormalization');

async function findSegmentsByChapterId(chapterId) {
  return prisma.chapterSegment.findMany({
    where: { chapterId },
    orderBy: { orderIndex: 'asc' },
  });
}

async function replaceChapterSegments(chapterId, parts) {
  await prisma.$transaction([
    prisma.chapterSegment.deleteMany({ where: { chapterId } }),
    prisma.chapterSegment.createMany({
      data: parts.map((originalText, orderIndex) => ({ chapterId, orderIndex, originalText })),
    }),
  ]);
  return findSegmentsByChapterId(chapterId);
}

async function findSegmentById(id) {
  return prisma.chapterSegment.findUnique({ where: { id } });
}

async function findSegmentWithNovelAccess(id) {
  return prisma.chapterSegment.findUnique({
    where: { id },
    include: {
      chapter: {
        include: {
          novel: {
            select: {
              uploaderId: true,
              sourceLanguage: true,
              targetLanguage: true,
              members: { select: { userId: true, role: true } },
              glossaryTerms: {
                select: { id: true, originalTerm: true, vietnameseTerm: true, category: true, notes: true },
              },
            },
          },
        },
      },
    },
  });
}

async function findPriorCompletedSegment(chapterId, orderIndex) {
  return prisma.chapterSegment.findFirst({
    where: {
      chapterId,
      orderIndex: { lt: orderIndex },
      status: 'COMPLETED',
    },
    orderBy: { orderIndex: 'desc' },
    select: { translatedText: true },
  });
}

async function updateSegmentOptimistic({ id, expectedDate, data }) {
  if (expectedDate) {
    const result = await prisma.chapterSegment.updateMany({
      where: { id, updatedAt: expectedDate },
      data,
    });
    return result.count > 0;
  }
  await prisma.chapterSegment.update({ where: { id }, data });
  return true;
}

async function updateSegmentById(id, data) {
  return prisma.chapterSegment.update({ where: { id }, data });
}

async function markSegmentsProcessing(segments) {
  if (!segments.length) return;
  await prisma.chapterSegment.updateMany({
    where: { id: { in: segments.map((s) => s.id) } },
    data: { status: 'PROCESSING', attempts: { increment: 1 }, errorMessage: null },
  });
}

async function markSegmentsFailed(segments, errorMessage, userId, chapterId, logUsage = true) {
  if (!segments.length) return;
  const ops = [
    prisma.chapterSegment.updateMany({
      where: { id: { in: segments.map((s) => s.id) } },
      data: { status: 'FAILED', errorMessage },
    }),
  ];
  if (logUsage) {
    ops.push(
      prisma.aiUsageLog.create({
        data: { userId, chapterId, segmentId: segments[0].id, success: false },
      })
    );
  }
  await prisma.$transaction(ops);
}

async function saveTranslatedSegmentsBatch(segments, translatedTexts, userId, chapterId, logUsage = true, metadata = {}) {
  const normalizedTexts = translatedTexts.map(prepareTranslatedText);
  const normalizedLocalCandidates = metadata.localCandidates?.map((val) => (val ? prepareTranslatedText(val) : val));
  const normalizedGeminiCandidates = metadata.geminiCandidates?.map((val) => (val ? prepareTranslatedText(val) : val));

  const ops = segments.map((segment, index) => (
    prisma.chapterSegment.update({
      where: { id: segment.id },
      data: {
        translatedText: normalizedTexts[index],
        status: 'COMPLETED',
        needsReview: metadata.needsReviewByIndex?.[index] ?? Boolean(metadata.needsReview),
        errorMessage: null,
        translationSource: metadata.sources?.[index] || metadata.source || undefined,
        localCandidate: normalizedLocalCandidates?.[index] || undefined,
        geminiCandidate: normalizedGeminiCandidates?.[index] || undefined,
        qualityScore: metadata.evaluations?.[index]?.score ?? undefined,
        qualityDetails: metadata.evaluations?.[index] || undefined,
      },
    })
  ));

  if (logUsage && segments.length > 0) {
    ops.push(
      prisma.aiUsageLog.create({
        data: { userId, chapterId, segmentId: segments[0].id, success: true },
      })
    );
  }
  await prisma.$transaction(ops);
}

async function saveLocalCandidatesBatch(segments, localOutputs, gate) {
  return prisma.$transaction(
    segments.map((segment, index) => prisma.chapterSegment.update({
      where: { id: segment.id },
      data: {
        localCandidate: localOutputs[index],
        qualityScore: gate.evaluations.get(segment.id).score,
        qualityDetails: gate.evaluations.get(segment.id),
        translationSource: 'LOCAL_CANDIDATE',
      },
    }))
  );
}

async function findDatasetSegments(user) {
  const whereClause = user.role === 'ADMIN'
    ? { chapter: { status: { in: ['REVIEWED', 'PUBLISHED'] } } }
    : { chapter: { status: { in: ['REVIEWED', 'PUBLISHED'] }, novel: { uploaderId: user.sub } } };

  return prisma.chapterSegment.findMany({
    where: whereClause,
    include: {
      chapter: {
        include: {
          novel: { select: { sourceLanguage: true, targetLanguage: true } },
        },
      },
      qaIssues: { select: { severity: true, ignored: true } },
    },
    orderBy: [{ chapterId: 'asc' }, { orderIndex: 'asc' }],
  });
}

module.exports = {
  findDatasetSegments,
  findPriorCompletedSegment,
  findSegmentById,
  findSegmentWithNovelAccess,
  findSegmentsByChapterId,
  markSegmentsFailed,
  markSegmentsProcessing,
  replaceChapterSegments,
  saveLocalCandidatesBatch,
  saveTranslatedSegmentsBatch,
  updateSegmentById,
  updateSegmentOptimistic,
};

