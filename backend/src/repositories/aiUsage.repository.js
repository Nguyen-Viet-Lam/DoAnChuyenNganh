const prisma = require('../config/database');

async function countAiUsageToday(userId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return prisma.aiUsageLog.count({
    where: { userId, createdAt: { gte: start } },
  });
}

async function createAiUsageLog({ userId, chapterId = null, segmentId = null, success }) {
  return prisma.aiUsageLog.create({
    data: { userId, chapterId, segmentId, success },
  });
}

module.exports = {
  countAiUsageToday,
  createAiUsageLog,
};

