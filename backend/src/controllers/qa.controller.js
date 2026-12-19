const qaWorkflowService = require('../services/qaWorkflow.service');
const { sendErrorResponse } = require('../utils/appError');

async function getChapterQa(req, res) {
  try {
    const result = await qaWorkflowService.getChapterQa(req.params.id, req.user);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải cảnh báo QA');
  }
}

async function runChapterQa(req, res) {
  try {
    const result = await qaWorkflowService.runChapterQa(req.params.id, req.user);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể chạy kiểm tra QA');
  }
}

async function ignoreIssue(req, res) {
  try {
    const data = await qaWorkflowService.ignoreQaIssue(req.params.id, req.user);
    return res.json({ message: 'Đã bỏ qua cảnh báo', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể bỏ qua cảnh báo QA');
  }
}

async function restoreIssue(req, res) {
  try {
    const data = await qaWorkflowService.restoreQaIssue(req.params.id, req.user);
    return res.json({ message: 'Đã khôi phục cảnh báo', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể khôi phục cảnh báo QA');
  }
}

module.exports = {
  getChapterQa,
  ignoreIssue,
  restoreIssue,
  runChapterQa,
};

