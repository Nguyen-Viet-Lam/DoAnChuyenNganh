const PUBLIC_NOVEL_LIST_SELECT = Object.freeze({
  id: true,
  title: true,
  author: true,
  description: true,
  coverUrl: true,
  targetLanguage: true,
  updatedAt: true,
  genres: { select: { genre: { select: { id: true, name: true, slug: true } } } },
  _count: { select: { chapters: { where: { status: 'PUBLISHED' } } } },
});

const PUBLIC_CHAPTER_LIST_SELECT = Object.freeze({
  id: true,
  chapterNumber: true,
  title: true,
  updatedAt: true,
});

const PUBLIC_CHAPTER_READ_SELECT = Object.freeze({
  id: true,
  chapterNumber: true,
  title: true,
  translatedContent: true,
  updatedAt: true,
  novel: { select: { id: true, title: true, author: true } },
});

function getPublicationTarget(currentStatus, action) {
  if (action === 'publish' && currentStatus === 'REVIEWED') return 'PUBLISHED';
  if (action === 'unpublish' && currentStatus === 'PUBLISHED') return 'REVIEWED';
  return null;
}

function formatPublicNovel(novel) {
  return {
    ...novel,
    genres: novel.genres.map((item) => item.genre),
    publishedChapters: novel._count.chapters,
    _count: undefined,
  };
}

module.exports = {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
  getPublicationTarget,
  formatPublicNovel,
};
