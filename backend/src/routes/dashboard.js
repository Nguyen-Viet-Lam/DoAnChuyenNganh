const express = require('express');
const prisma = require('../prismaClient');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { summarizeOwnedProjects } = require('../utils/dashboardStats');

const router = express.Router();
router.use(authenticate);

router.get('/me', async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  try {
    const [novels, aiCallsToday, readingCount, recentChapters] = await Promise.all([
      prisma.novel.findMany({
        where: { uploaderId: req.user.sub },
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
      }),
      prisma.aiUsageLog.count({ where: { userId: req.user.sub, createdAt: { gte: today } } }),
      prisma.readingProgress.count({ where: { userId: req.user.sub } }),
      prisma.chapter.findMany({
        where: { novel: { uploaderId: req.user.sub } },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        select: { id: true, chapterNumber: true, title: true, status: true, updatedAt: true, novel: { select: { id: true, title: true } } },
      }),
    ]);
    return res.json({
      data: {
        ...summarizeOwnedProjects(novels),
        aiCallsToday,
        readingCount,
        recentChapters,
      },
    });
  } catch {
    return res.status(500).json({ message: 'Không thể tải dashboard người dùng' });
  }
});

router.get('/admin', requireAdmin, async (req, res) => {
  try {
    const [totalUsers, lockedUsers, totalNovels, totalChapters, publishedChapters, recentUsers] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isLocked: true } }),
      prisma.novel.count(),
      prisma.chapter.count(),
      prisma.chapter.count({ where: { status: 'PUBLISHED' } }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, displayName: true, email: true, role: true, isLocked: true, createdAt: true },
      }),
    ]);
    return res.json({ data: { totalUsers, lockedUsers, totalNovels, totalChapters, publishedChapters, recentUsers } });
  } catch {
    return res.status(500).json({ message: 'Không thể tải dashboard quản trị' });
  }
});

module.exports = router;
