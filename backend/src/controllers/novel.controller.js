const {
  parseCreateNovelDto,
  parseNovelQueryDto,
  parseUpdateNovelDto,
} = require('../dto/novel.dto');
const novelService = require('../services/novel.service');
const { sendErrorResponse } = require('../utils/appError');

async function listNovels(req, res) {
  const queryDto = parseNovelQueryDto(req.query);
  try {
    const result = await novelService.listNovels(queryDto, req.user);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải danh sách tiểu thuyết');
  }
}

async function getNovel(req, res) {
  try {
    const data = await novelService.getNovelById(req.params.id, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi lấy chi tiết tiểu thuyết');
  }
}

async function createNovel(req, res) {
  const parsed = parseCreateNovelDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await novelService.createNovel(parsed, req.user);
    return res.status(201).json({ message: 'Tạo tiểu thuyết thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tạo tiểu thuyết');
  }
}

async function updateNovel(req, res) {
  const parsed = parseUpdateNovelDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await novelService.updateNovel(req.params.id, parsed, req.user);
    return res.json({ message: 'Cập nhật tiểu thuyết thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi cập nhật tiểu thuyết');
  }
}

async function deleteNovel(req, res) {
  try {
    await novelService.deleteNovel(req.params.id, req.user);
    return res.json({ message: 'Đã xóa tiểu thuyết thành công' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi xóa tiểu thuyết');
  }
}

module.exports = {
  createNovel,
  deleteNovel,
  getNovel,
  listNovels,
  updateNovel,
};
