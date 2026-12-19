const prisma = require('../config/database');

async function findProjectAccessById(projectId, userId) {
  return prisma.novel.findUnique({
    where: { id: projectId },
    include: {
      members: { where: { userId }, select: { id: true, userId: true, role: true } },
    },
  });
}

async function findProjectsList({ where, userId }) {
  return prisma.novel.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    take: 100,
    include: {
      uploader: { select: { id: true, displayName: true } },
      genres: { include: { genre: true } },
      members: {
        where: { userId },
        select: { id: true, userId: true, role: true },
      },
      chapters: {
        select: {
          status: true,
          segments: { select: { status: true } },
          qaIssues: { where: { ignored: false }, select: { id: true } },
        },
      },
      _count: { select: { chapters: true, members: true, glossaryTerms: true } },
    },
  });
}

async function findProjectDashboardById({ projectId, isMember, canManageMembers }) {
  return prisma.novel.findUnique({
    where: { id: projectId },
    include: {
      uploader: { select: { id: true, displayName: true, email: canManageMembers } },
      genres: { include: { genre: true } },
      members: {
        include: { user: { select: { id: true, displayName: true, email: canManageMembers } } },
        orderBy: { createdAt: 'asc' },
      },
      chapters: {
        where: isMember ? {} : { status: 'PUBLISHED' },
        orderBy: { chapterNumber: 'asc' },
        select: {
          id: true,
          chapterNumber: true,
          title: true,
          status: true,
          wordCount: true,
          updatedAt: true,
          segments: { select: { status: true } },
          qaIssues: { where: { ignored: false }, select: { id: true, severity: true } },
        },
      },
      _count: { select: { chapters: true, glossaryTerms: true, members: true } },
    },
  });
}

async function updateProjectVisibility(projectId, visibility) {
  return prisma.novel.update({
    where: { id: projectId },
    data: { visibility },
  });
}

async function upsertProjectMember({ novelId, userId, role }) {
  return prisma.projectMember.upsert({
    where: { novelId_userId: { novelId, userId } },
    update: { role },
    create: { novelId, userId, role },
    include: { user: { select: { id: true, displayName: true, email: true } } },
  });
}

async function updateProjectMemberRole({ memberId, novelId, role }) {
  return prisma.projectMember.updateMany({
    where: { id: memberId, novelId },
    data: { role },
  });
}

async function deleteProjectMember({ memberId, novelId }) {
  return prisma.projectMember.deleteMany({
    where: { id: memberId, novelId },
  });
}

module.exports = {
  deleteProjectMember,
  findProjectAccessById,
  findProjectDashboardById,
  findProjectsList,
  updateProjectMemberRole,
  updateProjectVisibility,
  upsertProjectMember,
};

