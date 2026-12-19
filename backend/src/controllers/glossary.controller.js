const {
  parseBatchGlossaryDto,
  parseCreateGlossaryDto,
  parseUpdateGlossaryDto,
} = require('../dto/glossary.dto');
const glossaryService = require('../services/glossary.service');
const { sendErrorResponse } = require('../utils/appError');

async function listTerms(req, res) {
  try {
    const result = await glossaryService.listGlossaryTerms({
      novelId: req.params.novelId,
      q: req.query.q,
      category: req.query.category,
      user: req.user,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tải bảng thuật ngữ');
  }
}

async function createTerm(req, res) {
  const parsed = parseCreateGlossaryDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await glossaryService.createGlossaryTerm({
      novelId: req.params.novelId,
      payload: parsed,
      user: req.user,
    });
    return res.status(201).json({ message: 'Thêm thuật ngữ thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể thêm thuật ngữ');
  }
}

async function batchImport(req, res) {
  const parsed = parseBatchGlossaryDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await glossaryService.batchImportGlossaryTerms({
      novelId: req.params.novelId,
      terms: parsed.terms,
      user: req.user,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể nhập danh sách thuật ngữ');
  }
}

async function getTerm(req, res) {
  try {
    const data = await glossaryService.getGlossaryTermById(req.params.id, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi lấy chi tiết thuật ngữ');
  }
}

async function updateTerm(req, res) {
  const parsed = parseUpdateGlossaryDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await glossaryService.updateGlossaryTerm({
      id: req.params.id,
      updateData: parsed.updateData,
      user: req.user,
    });
    return res.json({ message: 'Cập nhật thuật ngữ thành công', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi cập nhật thuật ngữ');
  }
}

async function deleteTerm(req, res) {
  try {
    await glossaryService.deleteGlossaryTerm(req.params.id, req.user);
    return res.json({ message: 'Đã xóa thuật ngữ thành công' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi xóa thuật ngữ');
  }
}

module.exports = {
  batchImport,
  createTerm,
  deleteTerm,
  getTerm,
  listTerms,
  updateTerm,
};

