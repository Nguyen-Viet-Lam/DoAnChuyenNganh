const { toPublicNovelDto } = require('../dto/public.dto');
const publicRepository = require('../repositories/public.repository');
const { createHttpError } = require('../utils/appError');

async function listPublishedNovels({ q, genreId }) {
  const where = {
    isSuspended: false,
    chapters: { some: { status: 'PUBLISHED' } },
  };
  if (q) {
    where.AND = [{
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { author: { contains: q, mode: 'insensitive' } },
      ],
    }];
  }
  if (genreId) {
    where.genres = { some: { genreId } };
  }

  const novels = await publicRepository.findPublishedNovels(where);
  return novels.map(toPublicNovelDto);
}

async function getPublishedNovelDetail(id) {
  const novel = await publicRepository.findPublishedNovelDetail(id);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy truyện đã xuất bản');
  }
  return toPublicNovelDto(novel);
}

async function getPublishedChapter(id) {
  const chapter = await publicRepository.findPublishedChapterById(id);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương đã xuất bản');
  }
  return {
    id: chapter.id,
    chapterNumber: chapter.chapterNumber,
    title: chapter.title,
    content: chapter.translatedContent || '',
    updatedAt: chapter.updatedAt,
    novel: chapter.novel,
  };
}

module.exports = {
  getPublishedChapter,
  getPublishedNovelDetail,
  listPublishedNovels,
};

