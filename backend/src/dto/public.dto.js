const {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
  getPublicationTarget,
  formatPublicNovel,
} = require('../utils/publicContent');

function parsePublicNovelsQueryDto(query = {}) {
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const genreId = typeof query.genreId === 'string' ? query.genreId.trim() : '';
  return { q, genreId };
}

function toPublicNovelDto(novel) {
  return formatPublicNovel(novel);
}

module.exports = {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
  getPublicationTarget,
  parsePublicNovelsQueryDto,
  toPublicNovelDto,
};
