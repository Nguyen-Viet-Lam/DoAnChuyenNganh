const genreRepository = require('../repositories/genre.repository');
const { createHttpError } = require('../utils/appError');

async function listGenres() {
  return genreRepository.findAllGenresOrdered();
}

async function createGenre({ name, slug, description }) {
  const existing = await genreRepository.findGenreByNameOrSlug(name, slug);
  if (existing) {
    throw createHttpError(409, 'Tên hoặc slug thể loại đã tồn tại');
  }
  return genreRepository.createGenre({ name, slug, description });
}

module.exports = {
  createGenre,
  listGenres,
};

