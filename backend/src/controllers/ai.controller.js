const {
  validateDatasetExportQueryDto,
  validateQuickTranslationDto,
} = require('../dto/ai.dto');
const aiQuickService = require('../services/aiQuick.service');
const { sendErrorResponse } = require('../utils/appError');

async function testConnection(req, res) {
  try {
    const result = await aiQuickService.checkGeminiHealth();
    return res.json(result);
  } catch {
    return res.status(500).json({
      status: 'error',
      message: 'Không thể kết nối với Gemini API',
    });
  }
}

async function getLocalStatus(req, res) {
  const status = await aiQuickService.checkLocalAiHealth();
  return res.json({ data: status });
}

async function exportDataset(req, res) {
  const download = req.query.download === '1';
  const parsedSplit = download ? validateDatasetExportQueryDto(req.query) : { split: 'train' };
  const split = parsedSplit.error ? 'train' : parsedSplit.split;

  try {
    const result = await aiQuickService.exportTrainingDataset({
      user: req.user,
      download,
      split,
    });
    if (result.download) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="novelverse-${result.split}.jsonl"`);
      return res.send(result.jsonl);
    }
    return res.json({ data: result.summary });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tổng hợp dataset huấn luyện');
  }
}

async function quickTranslate(req, res) {
  const validation = validateQuickTranslationDto(req.body || {});
  if (validation.error) return res.status(400).json({ message: validation.error });

  try {
    const result = await aiQuickService.quickTranslate(req.user.sub, validation);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi thực hiện dịch thuật AI');
  }
}

module.exports = {
  exportDataset,
  getLocalStatus,
  quickTranslate,
  testConnection,
};

