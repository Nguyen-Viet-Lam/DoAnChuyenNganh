const { parseUpdateSegmentDto } = require('../dto/editor.dto');
const editorService = require('../services/editor.service');
const { sendErrorResponse } = require('../utils/appError');

async function getChapterEditor(req, res) {
  try {
    const data = await editorService.getChapterEditorData(req.params.id, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải dữ liệu trình biên tập');
  }
}

async function updateSegment(req, res) {
  const parsed = parseUpdateSegmentDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await editorService.updateSegmentTranslation({
      segmentId: req.params.id,
      translatedText: parsed.translatedText,
      needsReview: parsed.needsReview,
      expectedDate: parsed.expectedDate,
      user: req.user,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi lưu bản dịch đoạn');
  }
}

async function toggleSegmentReview(req, res) {
  try {
    const result = await editorService.toggleSegmentReview(req.params.id, req.user);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi cập nhật trạng thái xem lại');
  }
}

async function completeChapterReview(req, res) {
  try {
    const result = await editorService.completeChapterReview({
      chapterId: req.params.id,
      force: Boolean(req.body?.force),
      user: req.user,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi hoàn tất biên tập chương');
  }
}

module.exports = {
  completeChapterReview,
  getChapterEditor,
  toggleSegmentReview,
  updateSegment,
};

