const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { testGeminiConnection, translateChapterText } = require('../services/geminiService');
const { getLocalAiStatus } = require('../services/localAiService');
const { buildDataset } = require('../utils/trainingDataset');
const { validateQuickTranslation } = require('../utils/validation');

const router = express.Router();
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 30;

async function usedToday(userId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return prisma.aiUsageLog.count({ where: { userId, createdAt: { gte: start } } });
}

async function recordUsage(userId, success) {
  await prisma.aiUsageLog.create({ data: { userId, success } }).catch(() => undefined);
}

// Kiểm tra kết nối Gemini API
router.get('/test-connection', authenticate, async (req, res) => {
  try {
    const result = await testGeminiConnection();
    return res.json({
      status: 'connected',
      message: 'Kết nối thành công với Google Gemini API',
      response: result,
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Không thể kết nối với Gemini API',
    });
  }
});

// Kiểm tra trạng thái Python Local AI Worker
router.get('/local-status', authenticate, async (req, res) => {
  const status = await getLocalAiStatus();
  return res.json({ data: status });
});

// Xem thống kê hoặc tải dataset sạch (.jsonl) từ các chương đã duyệt để đem đi fine-tune
router.get('/dataset/export', authenticate, async (req, res) => {
  try {
    const whereClause = req.user.role === 'ADMIN'
      ? { chapter: { status: { in: ['REVIEWED', 'PUBLISHED'] } } }
      : { chapter: { status: { in: ['REVIEWED', 'PUBLISHED'] }, novel: { uploaderId: req.user.sub } } };

    const segments = await prisma.chapterSegment.findMany({
      where: whereClause,
      include: {
        chapter: {
          include: {
            novel: { select: { sourceLanguage: true, targetLanguage: true } },
          },
        },
        qaIssues: { select: { severity: true, ignored: true } },
      },
      orderBy: [{ chapterId: 'asc' }, { orderIndex: 'asc' }],
    });

    const dataset = buildDataset(segments);
    if (req.query.download === '1') {
      const split = ['train', 'validation', 'test'].includes(req.query.split) ? req.query.split : 'train';
      const jsonl = dataset.splits[split].map((row) => JSON.stringify(row)).join('\n');
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="novelverse-${split}.jsonl"`);
      return res.send(jsonl);
    }

    return res.json({
      data: {
        status: dataset.status,
        minimumRequired: dataset.minimumRequired,
        total: dataset.total,
        counts: {
          train: dataset.splits.train.length,
          validation: dataset.splits.validation.length,
          test: dataset.splits.test.length,
        },
        sample: dataset.splits.train.slice(0, 3),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tổng hợp dataset huấn luyện' });
  }
});

// Thử nghiệm dịch nhanh một đoạn văn bản
router.post('/quick-translate', authenticate, async (req, res) => {
  const validation = validateQuickTranslation(req.body || {});
  if (validation.error) return res.status(400).json({ message: validation.error });

  try {
    if ((await usedToday(req.user.sub)) >= DAILY_LIMIT) {
      return res.status(429).json({ message: `Đã đạt giới hạn ${DAILY_LIMIT} lượt gọi AI trong ngày` });
    }
    const translated = await translateChapterText(validation);
    await recordUsage(req.user.sub, true);
    return res.json({
      original: validation.text,
      sourceLanguage: validation.sourceLang,
      targetLanguage: validation.targetLang,
      translated,
    });
  } catch (error) {
    await recordUsage(req.user.sub, false);
    return res.status(500).json({
      message: 'Lỗi khi thực hiện dịch thuật AI',
    });
  }
});

module.exports = router;
