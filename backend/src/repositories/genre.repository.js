const prisma = require('../config/database');

async function findAllGenresOrdered() {
  return prisma.genre.findMany({ orderBy: { name: 'asc' } });
}

async function findGenreByNameOrSlug(name, slug) {
  return prisma.genre.findFirst({
    where: { OR: [{ name }, { slug }] },
  });
}

async function createGenre({ name, slug, description }) {
  return prisma.genre.create({
    data: { name, slug, description },
  });
}

module.exports = {
  createGenre,
  findAllGenresOrdered,
  findGenreByNameOrSlug,
};

