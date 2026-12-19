const readingRepository = require('../repositories/reading.repository');
const { createHttpError } = require('../utils/appError');

async function listUserReadingProgress(userId) {
  return readingRepository.findPublishedReadingProgressByUser(userId);
}

async function getNovelReadingProgress(userId, novelId) {
  const progress = await readingRepository.findReadingProgressByUserAndNovel(userId, novelId);
  if (!progress || progress.chapter.status !== 'PUBLISHED') {
    throw createHttpError(404, 'Chưa có tiến độ đọc cho truyện này');
  }
  return progress;
}

async function saveReadingProgress({ userId, novelId, chapterId, progressPercent }) {
  const chapter = await readingRepository.findPublishedChapterInNovel(chapterId, novelId);
  if (!chapter) {
    throw createHttpError(404, 'Chương đã xuất bản không tồn tại trong truyện này');
  }
  return readingRepository.upsertReadingProgress({
    userId,
    novelId,
    chapterId: chapter.id,
    progressPercent,
  });
}

module.exports = {
  getNovelReadingProgress,
  listUserReadingProgress,
  saveReadingProgress,
};

