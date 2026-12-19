const prisma = require('../config/database');

const translationNovelSelect = {
  id: true,
  uploaderId: true,
  title: true,
  sourceLanguage: true,
  targetLanguage: true,
  description: true,
  glossaryTerms: {
    select: {
      originalTerm: true,
      vietnameseTerm: true,
      category: true,
      notes: true,
    },
  },
  members: { select: { userId: true, role: true } },
};

async function findNovelAccessById(novelId) {
  return prisma.novel.findUnique({
    where: { id: novelId },
    select: { id: true, title: true, uploaderId: true, members: { select: { userId: true, role: true } } },
  });
}

async function findChaptersByNovelId(novelId) {
  return prisma.chapter.findMany({
    where: { novelId },
    select: {
      id: true,
      chapterNumber: true,
      title: true,
      status: true,
      wordCount: true,
      createdAt: true,
      updatedAt: true,
      segments: { select: { status: true } },
    },
    orderBy: { chapterNumber: 'asc' },
  });
}

async function findChapterOrderList(novelId) {
  return prisma.chapter.findMany({
    where: { novelId },
    select: { id: true, chapterNumber: true },
    orderBy: { chapterNumber: 'asc' },
  });
}

async function swapChapterNumbers(current, adjacent) {
  return prisma.$transaction([
    prisma.chapter.update({ where: { id: current.id }, data: { chapterNumber: 0 } }),
    prisma.chapter.update({ where: { id: adjacent.id }, data: { chapterNumber: current.chapterNumber } }),
    prisma.chapter.update({ where: { id: current.id }, data: { chapterNumber: adjacent.chapterNumber } }),
  ]);
}

async function findChapterDetailById(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: {
      novel: {
        select: {
          id: true,
          title: true,
          uploaderId: true,
          members: { select: { userId: true, role: true } },
          sourceLanguage: true,
          targetLanguage: true,
        },
      },
    },
  });
}

async function findLastChapterNumber(novelId) {
  const lastChapter = await prisma.chapter.findFirst({
    where: { novelId },
    orderBy: { chapterNumber: 'desc' },
    select: { chapterNumber: true },
  });
  return lastChapter ? lastChapter.chapterNumber : 0;
}

async function createChapter(data) {
  return prisma.chapter.create({ data });
}

async function findChapterForUpdate(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: {
      novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } },
      _count: { select: { segments: true } },
    },
  });
}

async function updateChapter(id, data) {
  return prisma.chapter.update({ where: { id }, data });
}

async function findChapterForPublication(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: {
      novel: {
        select: {
          uploaderId: true,
          isSuspended: true,
          members: { select: { userId: true, role: true } },
        },
      },
    },
  });
}

async function updateChapterStatus(id, status) {
  return prisma.chapter.update({
    where: { id },
    data: { status },
    select: { id: true, chapterNumber: true, title: true, status: true, updatedAt: true },
  });
}

async function deleteChapterById(id) {
  return prisma.chapter.delete({ where: { id } });
}

async function findChapterForEditor(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: {
      novel: {
        select: {
          id: true,
          title: true,
          originalTitle: true,
          sourceLanguage: true,
          targetLanguage: true,
          uploaderId: true,
          members: { select: { userId: true, role: true } },
          glossaryTerms: {
            select: {
              id: true,
              originalTerm: true,
              vietnameseTerm: true,
              category: true,
              notes: true,
            },
            orderBy: { originalTerm: 'asc' },
          },
          chapters: {
            select: {
              id: true,
              chapterNumber: true,
              title: true,
              status: true,
              segments: { select: { status: true, needsReview: true } },
            },
            orderBy: { chapterNumber: 'asc' },
          },
        },
      },
      segments: { orderBy: { orderIndex: 'asc' } },
    },
  });
}

async function findChapterForCompleteReview(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: {
      novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } },
      segments: { orderBy: { orderIndex: 'asc' } },
    },
  });
}

async function completeChapterReview(id, translatedContent) {
  return prisma.chapter.update({
    where: { id },
    data: { status: 'REVIEWED', translatedContent },
  });
}

async function findChapterForTranslation(id) {
  return prisma.chapter.findUnique({
    where: { id },
    include: { novel: { select: translationNovelSelect } },
  });
}

async function acquireTranslatingLock({ chapterId, style, staleCutoff }) {
  return prisma.chapter.updateMany({
    where: {
      id: chapterId,
      status: { notIn: ['REVIEWED', 'PUBLISHED'] },
      OR: [{ status: { not: 'TRANSLATING' } }, { updatedAt: { lt: staleCutoff } }],
    },
    data: { status: 'TRANSLATING', translationStyle: style },
  });
}

async function findRecentChaptersByOwner(userId, take = 6) {
  return prisma.chapter.findMany({
    where: {
      novel: {
        OR: [
          { uploaderId: userId },
          { members: { some: { userId } } },
        ],
      },
    },
    orderBy: { updatedAt: 'desc' },
    take,
    select: {
      id: true,
      chapterNumber: true,
      title: true,
      status: true,
      updatedAt: true,
      novel: { select: { id: true, title: true } },
    },
  });
}

async function getAdminChapterStats() {
  return Promise.all([
    prisma.chapter.count(),
    prisma.chapter.count({ where: { status: 'PUBLISHED' } }),
  ]);
}

module.exports = {
  acquireTranslatingLock,
  completeChapterReview,
  createChapter,
  deleteChapterById,
  findChapterDetailById,
  findChapterForCompleteReview,
  findChapterForEditor,
  findChapterForPublication,
  findChapterForTranslation,
  findChapterForUpdate,
  findChapterOrderList,
  findChaptersByNovelId,
  findLastChapterNumber,
  findNovelAccessById,
  findRecentChaptersByOwner,
  getAdminChapterStats,
  swapChapterNumbers,
  updateChapter,
  updateChapterStatus,
};

