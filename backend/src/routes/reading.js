const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { validateReadingProgressInput } = require('../utils/readingProgress');

const router = express.Router();

const progressInclude = {
  novel: { select: { id: true, title: true, author: true, coverUrl: true } },
  chapter: { select: { id: true, chapterNumber: true, title: true, status: true } },
};

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const progress = await prisma.readingProgress.findMany({
      where: { userId: req.user.sub, chapter: { status: 'PUBLISHED' } },
      include: progressInclude,
      orderBy: { updatedAt: 'desc' },
    });
    return res.json({ data: progress });
  } catch {
    return res.status(500).json({ message: 'Không thể tải tiến độ đọc' });
  }
});

router.get('/:novelId', async (req, res) => {
  try {
    const progress = await prisma.readingProgress.findUnique({
      where: { userId_novelId: { userId: req.user.sub, novelId: req.params.novelId } },
      include: progressInclude,
    });
    if (!progress || progress.chapter.status !== 'PUBLISHED') {
      return res.status(404).json({ message: 'Chưa có tiến độ đọc cho truyện này' });
    }
    return res.json({ data: progress });
  } catch {
    return res.status(500).json({ message: 'Không thể tải tiến độ đọc' });
  }
});

router.put('/:novelId', async (req, res) => {
  const parsed = validateReadingProgressInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  try {
    const chapter = await prisma.chapter.findFirst({
      where: { id: parsed.chapterId, novelId: req.params.novelId, status: 'PUBLISHED' },
      select: { id: true, novelId: true },
    });
    if (!chapter) return res.status(404).json({ message: 'Chương đã xuất bản không tồn tại trong truyện này' });

    const progress = await prisma.readingProgress.upsert({
      where: { userId_novelId: { userId: req.user.sub, novelId: req.params.novelId } },
      update: { chapterId: chapter.id, progressPercent: parsed.progressPercent },
      create: {
        userId: req.user.sub,
        novelId: req.params.novelId,
        chapterId: chapter.id,
        progressPercent: parsed.progressPercent,
      },
      include: progressInclude,
    });
    return res.json({ message: 'Đã lưu tiến độ đọc', data: progress });
  } catch {
    return res.status(500).json({ message: 'Không thể lưu tiến độ đọc' });
  }
});

module.exports = router;
