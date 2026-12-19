const {
  parseRetranslateSegmentDto,
  parseTranslateChapterDto,
} = require('../dto/translation.dto');
const translationService = require('../services/translationOrchestrator.service');
const { sendErrorResponse } = require('../utils/appError');

function getStyles(req, res) {
  return res.json({ data: translationService.getAvailableStyles() });
}

async function getUsage(req, res) {
  try {
    const data = await translationService.getTranslationUsage(req.user.sub);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải thống kê lượt gọi AI');
  }
}

async function getCapabilities(req, res) {
  const data = await translationService.getTranslationCapabilities();
  return res.json({ data });
}

async function getChapterSegments(req, res) {
  try {
    const result = await translationService.listChapterSegments(req.params.id, req.user);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải các đoạn dịch');
  }
}

async function translateChapter(req, res) {
  const parsed = parseTranslateChapterDto(req.body || {});
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await translationService.translateChapter({
      chapterId: req.params.id,
      ...parsed,
      user: req.user,
    });
    return res.status(result.status).json(result.body);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi xử lý dịch chương');
  }
}

async function retranslateSegment(req, res) {
  const parsed = parseRetranslateSegmentDto(req.body || {});
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await translationService.retranslateSegment({
      segmentId: req.params.id,
      ...parsed,
      user: req.user,
    });
    return res.status(result.status).json(result.body);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi dịch lại đoạn');
  }
}

module.exports = {
  getCapabilities,
  getChapterSegments,
  getStyles,
  getUsage,
  retranslateSegment,
  translateChapter,
};

