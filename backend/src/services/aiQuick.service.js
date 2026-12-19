const { AI_DAILY_LIMIT } = require('../config/ai');
const aiUsageRepository = require('../repositories/aiUsage.repository');
const segmentRepository = require('../repositories/segment.repository');
const { buildDataset } = require('../utils/trainingDataset');
const { createHttpError } = require('../utils/appError');
const { testGeminiConnection, translateChapterText } = require('./geminiService');
const { getLocalAiStatus } = require('./localAiService');

async function recordUsageSafe(userId, success) {
  await aiUsageRepository.createAiUsageLog({ userId, success }).catch(() => undefined);
}

async function checkGeminiHealth() {
  const result = await testGeminiConnection();
  return {
    status: 'connected',
    message: 'Kết nối thành công với Google Gemini API',
    response: result,
  };
}

async function checkLocalAiHealth() {
  return getLocalAiStatus();
}

async function exportTrainingDataset({ user, download, split }) {
  const segments = await segmentRepository.findDatasetSegments(user);
  const dataset = buildDataset(segments);

  if (download) {
    const selectedSplit = dataset.splits[split] ? split : 'train';
    return {
      download: true,
      split: selectedSplit,
      jsonl: dataset.splits[selectedSplit].map((row) => JSON.stringify(row)).join('\n'),
    };
  }

  return {
    download: false,
    summary: {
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
  };
}

async function quickTranslate(userId, payload) {
  if ((await aiUsageRepository.countAiUsageToday(userId)) >= AI_DAILY_LIMIT) {
    throw createHttpError(429, `Đã đạt giới hạn ${AI_DAILY_LIMIT} lượt gọi AI trong ngày`);
  }

  try {
    const translated = await translateChapterText(payload);
    await recordUsageSafe(userId, true);
    return {
      original: payload.text,
      sourceLanguage: payload.sourceLang,
      targetLanguage: payload.targetLang,
      translated,
    };
  } catch (error) {
    await recordUsageSafe(userId, false);
    throw error;
  }
}

module.exports = {
  checkGeminiHealth,
  checkLocalAiHealth,
  exportTrainingDataset,
  quickTranslate,
};

