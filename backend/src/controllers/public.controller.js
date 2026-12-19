const { parsePublicNovelsQueryDto } = require('../dto/public.dto');
const publicService = require('../services/public.service');
const { sendErrorResponse } = require('../utils/appError');

async function listNovels(req, res) {
  const queryDto = parsePublicNovelsQueryDto(req.query);
  try {
    const data = await publicService.listPublishedNovels(queryDto);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải thư viện đọc');
  }
}

async function getNovelDetail(req, res) {
  try {
    const data = await publicService.getPublishedNovelDetail(req.params.id);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải thông tin truyện');
  }
}

async function getChapterContent(req, res) {
  try {
    const data = await publicService.getPublishedChapter(req.params.id);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải nội dung chương');
  }
}

module.exports = {
  getChapterContent,
  getNovelDetail,
  listNovels,
};

