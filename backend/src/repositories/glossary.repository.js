const prisma = require('../config/database');

async function findNovelForGlossaryAccess(novelId) {
  return prisma.novel.findUnique({
    where: { id: novelId },
    select: { id: true, uploaderId: true, members: { select: { userId: true, role: true } } },
  });
}

async function findGlossaryTermsByNovel(where) {
  return prisma.glossaryTerm.findMany({
    where,
    orderBy: [{ category: 'asc' }, { originalTerm: 'asc' }],
  });
}

async function findGlossaryTermByOriginal(novelId, originalTerm) {
  return prisma.glossaryTerm.findUnique({
    where: {
      novelId_originalTerm: { novelId, originalTerm },
    },
  });
}

async function createGlossaryTerm(data) {
  return prisma.glossaryTerm.create({ data });
}

async function upsertGlossaryTerm({ novelId, originalTerm, vietnameseTerm, category, notes }) {
  return prisma.glossaryTerm.upsert({
    where: {
      novelId_originalTerm: { novelId, originalTerm },
    },
    update: { vietnameseTerm, category, notes },
    create: { novelId, originalTerm, vietnameseTerm, category, notes },
  });
}

async function findGlossaryTermWithNovelAccess(id) {
  return prisma.glossaryTerm.findUnique({
    where: { id },
    include: {
      novel: {
        select: { id: true, title: true, uploaderId: true, members: { select: { userId: true, role: true } } },
      },
    },
  });
}

async function updateGlossaryTerm(id, data) {
  return prisma.glossaryTerm.update({ where: { id }, data });
}

async function deleteGlossaryTerm(id) {
  return prisma.glossaryTerm.delete({ where: { id } });
}

module.exports = {
  createGlossaryTerm,
  deleteGlossaryTerm,
  findGlossaryTermByOriginal,
  findGlossaryTermWithNovelAccess,
  findGlossaryTermsByNovel,
  findNovelForGlossaryAccess,
  updateGlossaryTerm,
  upsertGlossaryTerm,
};

