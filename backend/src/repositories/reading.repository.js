const prisma = require('../config/database');

const readingProgressInclude = {
  novel: { select: { id: true, title: true, author: true, coverUrl: true } },
  chapter: { select: { id: true, chapterNumber: true, title: true, status: true } },
};

async function findPublishedReadingProgressByUser(userId) {
  return prisma.readingProgress.findMany({
    where: { userId, chapter: { status: 'PUBLISHED' } },
    include: readingProgressInclude,
    orderBy: { updatedAt: 'desc' },
  });
}

async function findReadingProgressByUserAndNovel(userId, novelId) {
  return prisma.readingProgress.findUnique({
    where: { userId_novelId: { userId, novelId } },
    include: readingProgressInclude,
  });
}

async function findPublishedChapterInNovel(chapterId, novelId) {
  return prisma.chapter.findFirst({
    where: { id: chapterId, novelId, status: 'PUBLISHED' },
    select: { id: true, novelId: true },
  });
}

async function upsertReadingProgress({ userId, novelId, chapterId, progressPercent }) {
  return prisma.readingProgress.upsert({
    where: { userId_novelId: { userId, novelId } },
    update: { chapterId, progressPercent },
    create: { userId, novelId, chapterId, progressPercent },
    include: readingProgressInclude,
  });
}

async function countReadingProgressByUser(userId) {
  return prisma.readingProgress.count({ where: { userId } });
}

module.exports = {
  countReadingProgressByUser,
  findPublishedChapterInNovel,
  findPublishedReadingProgressByUser,
  findReadingProgressByUserAndNovel,
  upsertReadingProgress,
};

