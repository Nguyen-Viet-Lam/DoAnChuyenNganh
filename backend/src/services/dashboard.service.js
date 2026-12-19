const aiUsageRepository = require('../repositories/aiUsage.repository');
const chapterRepository = require('../repositories/chapter.repository');
const moderationRepository = require('../repositories/moderation.repository');
const novelRepository = require('../repositories/novel.repository');
const readingRepository = require('../repositories/reading.repository');
const userRepository = require('../repositories/user.repository');
const { toModerationLogDto } = require('../dto/admin.dto');
const { summarizeOwnedProjects } = require('../utils/dashboardStats');

async function getUserDashboard(userId) {
  const [novels, aiCallsToday, readingCount, recentChapters] = await Promise.all([
    novelRepository.findDashboardOwnedNovels(userId),
    aiUsageRepository.countAiUsageToday(userId),
    readingRepository.countReadingProgressByUser(userId),
    chapterRepository.findRecentChaptersByOwner(userId, 6),
  ]);

  return {
    ...summarizeOwnedProjects(novels),
    aiCallsToday,
    readingCount,
    recentChapters,
  };
}

async function getAdminDashboard() {
  const [
    [totalUsers, lockedUsers, totalAuthors, recentUsers],
    totalNovels,
    suspendedNovels,
    [totalChapters, publishedChapters],
    recentModerationLogs,
  ] = await Promise.all([
    userRepository.getAdminUserStats(),
    novelRepository.countAllNovels(),
    moderationRepository.countSuspendedNovels(),
    chapterRepository.getAdminChapterStats(),
    moderationRepository.findRecentModerationLogs(6),
  ]);

  return {
    totalUsers,
    lockedUsers,
    totalAuthors,
    totalNovels,
    suspendedNovels,
    totalChapters,
    publishedChapters,
    recentUsers,
    recentModerationLogs: recentModerationLogs.map(toModerationLogDto),
  };
}

module.exports = {
  getAdminDashboard,
  getUserDashboard,
};

