const { validateReadingProgressDto } = require('../dto/reading.dto');
const readingService = require('../services/reading.service');
const { sendErrorResponse } = require('../utils/appError');

async function listProgress(req, res) {
  try {
    const data = await readingService.listUserReadingProgress(req.user.sub);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải tiến độ đọc');
  }
}

async function getNovelProgress(req, res) {
  try {
    const data = await readingService.getNovelReadingProgress(req.user.sub, req.params.novelId);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải tiến độ đọc');
  }
}

async function saveNovelProgress(req, res) {
  const parsed = validateReadingProgressDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  try {
    const data = await readingService.saveReadingProgress({
      userId: req.user.sub,
      novelId: req.params.novelId,
      chapterId: parsed.chapterId,
      progressPercent: parsed.progressPercent,
    });
    return res.json({ message: 'Đã lưu tiến độ đọc', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể lưu tiến độ đọc');
  }
}

module.exports = {
  getNovelProgress,
  listProgress,
  saveNovelProgress,
};

