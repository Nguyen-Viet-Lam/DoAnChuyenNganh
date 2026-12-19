const prisma = require('../config/database');
const {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
} = require('../dto/public.dto');

async function findPublishedNovels(where) {
  return prisma.novel.findMany({
    where,
    select: PUBLIC_NOVEL_LIST_SELECT,
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });
}

async function findPublishedNovelDetail(id) {
  return prisma.novel.findFirst({
    where: { id, isSuspended: false, chapters: { some: { status: 'PUBLISHED' } } },
    select: {
      ...PUBLIC_NOVEL_LIST_SELECT,
      chapters: {
        where: { status: 'PUBLISHED' },
        select: PUBLIC_CHAPTER_LIST_SELECT,
        orderBy: { chapterNumber: 'asc' },
      },
    },
  });
}

async function findPublishedChapterById(id) {
  return prisma.chapter.findFirst({
    where: { id, status: 'PUBLISHED', novel: { isSuspended: false } },
    select: PUBLIC_CHAPTER_READ_SELECT,
  });
}

module.exports = {
  findPublishedChapterById,
  findPublishedNovelDetail,
  findPublishedNovels,
};

