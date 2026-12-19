const prisma = require('../config/database');

async function createModerationLog(data) {
  return prisma.moderationLog.create({
    data,
    include: {
      admin: { select: { id: true, displayName: true, email: true } },
    },
  });
}

async function findModerationLogsPaged({ where, skip, take }) {
  return Promise.all([
    prisma.moderationLog.count({ where }),
    prisma.moderationLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        admin: { select: { id: true, displayName: true, email: true } },
      },
    }),
  ]);
}

async function findRecentModerationLogs(take = 6) {
  return prisma.moderationLog.findMany({
    take,
    orderBy: { createdAt: 'desc' },
    include: {
      admin: { select: { id: true, displayName: true, email: true } },
    },
  });
}

async function findNovelModerationTargetById(id) {
  return prisma.novel.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      isSuspended: true,
      suspendedReason: true,
      suspendedAt: true,
      uploaderId: true,
      uploader: {
        select: {
          id: true,
          email: true,
          displayName: true,
        },
      },
    },
  });
}

async function updateNovelSuspension(id, { isSuspended, suspendedReason, suspendedAt }) {
  return prisma.novel.update({
    where: { id },
    data: {
      isSuspended,
      suspendedReason,
      suspendedAt,
    },
    select: {
      id: true,
      title: true,
      status: true,
      visibility: true,
      isSuspended: true,
      suspendedReason: true,
      suspendedAt: true,
      updatedAt: true,
    },
  });
}

async function countSuspendedNovels() {
  return prisma.novel.count({ where: { isSuspended: true } });
}

module.exports = {
  countSuspendedNovels,
  createModerationLog,
  findModerationLogsPaged,
  findNovelModerationTargetById,
  findRecentModerationLogs,
  updateNovelSuspension,
};

