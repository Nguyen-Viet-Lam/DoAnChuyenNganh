const { CHAPTER_STATUSES, PROTECTED_CHAPTER_STATUSES } = require('../entities/enums');
const { summarizeChapterProgress } = require('../utils/chapterOrdering');

function validateDirectChapterStatus(status) {
  if (!CHAPTER_STATUSES.has(status)) return 'Trạng thái chương không hợp lệ';
  if (PROTECTED_CHAPTER_STATUSES.has(status)) {
    return 'Hãy dùng quy trình duyệt và xuất bản; không thể đặt trực tiếp trạng thái này.';
  }
  return null;
}

function countWords(str) {
  if (!str) return 0;
  if (/\p{Script=Han}/u.test(str)) {
    const words = new Intl.Segmenter('zh', { granularity: 'word' }).segment(str);
    return Array.from(words).filter((part) => part.isWordLike).length;
  }
  return str.trim().split(/\s+/).length;
}

function parseCreateChapterDto(body = {}) {
  const { chapterNumber, title, originalContent, translatedContent, status = 'DRAFT' } = body;
  if (!title || !originalContent) {
    return { error: 'Vui lòng cung cấp tiêu đề và nội dung gốc của chương' };
  }
  if (chapterNumber !== undefined && (!Number.isInteger(Number(chapterNumber)) || Number(chapterNumber) < 1)) {
    return { error: 'Số chương phải là số nguyên dương' };
  }
  if (['REVIEWED', 'PUBLISHED'].includes(status)) {
    return { error: 'Chương mới phải hoàn tất quy trình dịch và duyệt trước khi xuất bản' };
  }
  const statusError = validateDirectChapterStatus(status);
  if (statusError) return { error: statusError };

  return {
    chapterNumber: chapterNumber !== undefined ? Number(chapterNumber) : undefined,
    title: String(title).trim(),
    originalContent: String(originalContent).trim(),
    translatedContent,
    status,
    wordCount: countWords(originalContent),
  };
}

function parseUpdateChapterDto(body = {}) {
  const { chapterNumber, title, originalContent, translatedContent, status } = body;
  if (chapterNumber !== undefined && (!Number.isInteger(Number(chapterNumber)) || Number(chapterNumber) < 1)) {
    return { error: 'Số chương phải là số nguyên dương' };
  }
  if (status !== undefined && status !== 'PUBLISHED' && status !== 'REVIEWED') {
    const statusError = validateDirectChapterStatus(status);
    if (statusError) return { error: statusError };
  } else if (status !== undefined && !CHAPTER_STATUSES.has(status)) {
    return { error: 'Trạng thái chương không hợp lệ' };
  }

  return { chapterNumber, title, originalContent, translatedContent, status };
}

function parseMoveChapterDto(body = {}) {
  const { direction } = body;
  if (!['up', 'down'].includes(direction)) {
    return { error: 'Hướng sắp xếp phải là up hoặc down' };
  }
  return { direction };
}

function parsePublicationActionDto(body = {}) {
  const { action } = body;
  if (!['publish', 'unpublish'].includes(action)) {
    return { error: 'Thao tác phải là publish hoặc unpublish' };
  }
  return { action };
}

function toChapterListItemDto({ segments, ...chapter }) {
  return {
    ...chapter,
    ...summarizeChapterProgress(segments || []),
  };
}

module.exports = {
  countWords,
  parseCreateChapterDto,
  parseMoveChapterDto,
  parsePublicationActionDto,
  parseUpdateChapterDto,
  toChapterListItemDto,
  validateDirectChapterStatus,
};

