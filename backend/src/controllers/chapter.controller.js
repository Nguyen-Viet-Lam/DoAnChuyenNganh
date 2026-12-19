const {
  parseCreateChapterDto,
  parseMoveChapterDto,
  parsePublicationActionDto,
  parseUpdateChapterDto,
} = require('../dto/chapter.dto');
const chapterService = require('../services/chapter.service');
const { sendErrorResponse } = require('../utils/appError');

async function listChapters(req, res) {
  try {
    const data = await chapterService.listChaptersByNovel(req.params.novelId, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải danh sách chương');
  }
}

async function moveChapter(req, res) {
  const parsed = parseMoveChapterDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    await chapterService.moveChapterOrder({
      novelId: req.params.novelId,
      chapterId: req.params.id,
      direction: parsed.direction,
      user: req.user,
    });
    return res.json({ message: 'Đã cập nhật thứ tự chương' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật thứ tự chương');
  }
}

async function getChapter(req, res) {
  try {
    const data = await chapterService.getChapterDetail(req.params.id, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi lấy chi tiết chương');
  }
}

async function createChapter(req, res) {
  const parsed = parseCreateChapterDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await chapterService.createChapter({
      novelId: req.params.novelId,
      payload: parsed,
      user: req.user,
    });
    return res.status(201).json({ message: 'Tạo chương thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tạo chương');
  }
}

async function updateChapter(req, res) {
  const parsed = parseUpdateChapterDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await chapterService.updateChapter({
      chapterId: req.params.id,
      payload: parsed,
      user: req.user,
    });
    return res.json({ message: 'Cập nhật chương thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi cập nhật chương');
  }
}

async function updatePublication(req, res) {
  const parsed = parsePublicationActionDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await chapterService.updateChapterPublication({
      chapterId: req.params.id,
      action: parsed.action,
      user: req.user,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật trạng thái xuất bản');
  }
}

async function deleteChapter(req, res) {
  try {
    await chapterService.deleteChapter(req.params.id, req.user);
    return res.json({ message: 'Đã xóa chương thành công' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi xóa chương');
  }
}

module.exports = {
  createChapter,
  deleteChapter,
  getChapter,
  listChapters,
  moveChapter,
  updateChapter,
  updatePublication,
};

