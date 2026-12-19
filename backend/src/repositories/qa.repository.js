const prisma = require('../config/database');

async function findChapterForQaAccess(chapterId) {
  return prisma.chapter.findUnique({
    where: { id: chapterId },
    include: {
      novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } },
    },
  });
}

async function findQaIssueWithNovelAccess(issueId) {
  return prisma.translationQaIssue.findUnique({
    where: { id: issueId },
    include: {
      chapter: {
        include: {
          novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } },
        },
      },
    },
  });
}

async function setQaIssueIgnored(issueId, ignored) {
  return prisma.translationQaIssue.update({
    where: { id: issueId },
    data: {
      ignored,
      ignoredAt: ignored ? new Date() : null,
    },
  });
}

module.exports = {
  findChapterForQaAccess,
  findQaIssueWithNovelAccess,
  setQaIssueIgnored,
};

