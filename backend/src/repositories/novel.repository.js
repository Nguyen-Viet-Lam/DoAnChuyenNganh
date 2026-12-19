const prisma = require('../config/database');

async function findNovelsPaged({ where, skip, take, userId }) {
  return Promise.all([
    prisma.novel.count({ where }),
    prisma.novel.findMany({
      where,
      skip,
      take,
      orderBy: { updatedAt: 'desc' },
      include: {
        uploader: { select: { id: true, displayName: true } },
        genres: { include: { genre: true } },
        chapters: {
          select: {
            status: true,
            segments: { select: { status: true } },
          },
        },
        _count: { select: { chapters: true, glossaryTerms: true } },
        members: { where: { userId }, select: { userId: true, role: true } },
      },
    }),
  ]);
}

async function findNovelDetailById(id, userId) {
  return prisma.novel.findUnique({
    where: { id },
    include: {
      uploader: { select: { id: true, displayName: true } },
      genres: { include: { genre: true } },
      chapters: {
        select: {
          id: true,
          chapterNumber: true,
          title: true,
          status: true,
          wordCount: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { chapterNumber: 'asc' },
      },
      members: { where: { userId }, select: { userId: true, role: true } },
    },
  });
}

async function findNovelWithMembersById(id, userId) {
  return prisma.novel.findUnique({
    where: { id },
    include: {
      members: { where: { userId }, select: { userId: true, role: true } },
    },
  });
}

async function createNovel({ genreIds, ...novelData }) {
  return prisma.novel.create({
    data: {
      ...novelData,
      genres: {
        create: genreIds.map((genreId) => ({
          genre: { connect: { id: genreId } },
        })),
      },
    },
    include: {
      genres: { include: { genre: true } },
    },
  });
}

async function updateNovelWithGenres(id, updateData, genreIds) {
  const data = { ...updateData };
  if (Array.isArray(genreIds)) {
    await prisma.novelGenre.deleteMany({ where: { novelId: id } });
    data.genres = {
      create: genreIds.map((genreId) => ({
        genre: { connect: { id: genreId } },
      })),
    };
  }
  return prisma.novel.update({
    where: { id },
    data,
    include: {
      genres: { include: { genre: true } },
    },
  });
}

async function deleteNovelById(id) {
  return prisma.novel.delete({ where: { id } });
}

async function findDashboardOwnedNovels(userId) {
  return prisma.novel.findMany({
    where: {
      OR: [
        { uploaderId: userId },
        { members: { some: { userId } } },
      ],
    },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      chapters: {
        select: {
          id: true,
          status: true,
          qaIssues: { where: { ignored: false }, select: { id: true } },
          segments: { select: { status: true } },
        },
      },
    },
  });
}

async function countAllNovels() {
  return prisma.novel.count();
}

module.exports = {
  countAllNovels,
  createNovel,
  deleteNovelById,
  findDashboardOwnedNovels,
  findNovelDetailById,
  findNovelWithMembersById,
  findNovelsPaged,
  updateNovelWithGenres,
};

