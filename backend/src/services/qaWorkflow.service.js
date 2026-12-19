const qaRepository = require('../repositories/qa.repository');
const { createHttpError } = require('../utils/appError');
const { canEditNovel } = require('../utils/permissions');
const { listQaIssues, runQaForChapter } = require('./qaService');

async function ensureEditableChapter(chapterId, user) {
  const chapter = await qaRepository.findChapterForQaAccess(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương truyện');
  }
  if (!canEditNovel(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền kiểm tra chương này');
  }
  return chapter;
}

async function getChapterQa(chapterId, user) {
  const chapter = await ensureEditableChapter(chapterId, user);
  const result = await listQaIssues(chapter.id);
  return { data: result.issues, summary: result.summary };
}

async function runChapterQa(chapterId, user) {
  const chapter = await ensureEditableChapter(chapterId, user);
  const result = await runQaForChapter(chapter.id);
  return {
    message: 'Đã kiểm tra chất lượng bản dịch',
    data: result.issues,
    summary: result.summary,
  };
}

async function ignoreQaIssue(issueId, user) {
  const issue = await qaRepository.findQaIssueWithNovelAccess(issueId);
  if (!issue) {
    throw createHttpError(404, 'Không tìm thấy cảnh báo QA');
  }
  if (!canEditNovel(issue.chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền thao tác');
  }
  if (issue.severity === 'ERROR') {
    throw createHttpError(400, 'Lỗi bắt buộc phải được sửa, không thể bỏ qua');
  }
  return qaRepository.setQaIssueIgnored(issue.id, true);
}

async function restoreQaIssue(issueId, user) {
  const issue = await qaRepository.findQaIssueWithNovelAccess(issueId);
  if (!issue) {
    throw createHttpError(404, 'Không tìm thấy cảnh báo QA');
  }
  if (!canEditNovel(issue.chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền thao tác');
  }
  return qaRepository.setQaIssueIgnored(issue.id, false);
}

module.exports = {
  getChapterQa,
  ignoreQaIssue,
  restoreQaIssue,
  runChapterQa,
};

