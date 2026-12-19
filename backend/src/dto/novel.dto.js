const { NOVEL_STATUSES, NOVEL_VISIBILITIES, SUPPORTED_LANGUAGES } = require('../entities/enums');
const { validateCoverUrl } = require('../utils/validation');
const { roleFromNovel } = require('../utils/permissions');
const { summarizeNovelProgress } = require('../utils/chapterOrdering');

function parseNovelQueryDto(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 50));
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    q: query.q,
    status: query.status,
    genreId: query.genreId,
    sourceLanguage: query.sourceLanguage,
    uploaderId: typeof query.uploaderId === 'string' ? query.uploaderId : undefined,
  };
}

function parseCreateNovelDto(body = {}) {
  const {
    title,
    originalTitle,
    author,
    description,
    coverUrl,
    sourceLanguage = 'zh',
    targetLanguage = 'vi',
    status = 'ONGOING',
    visibility = 'PRIVATE',
    genreIds = [],
  } = body;

  if (!title) return { error: 'Tiêu đề tiểu thuyết không được để trống' };
  if (!NOVEL_STATUSES.has(status)) return { error: 'Trạng thái truyện không hợp lệ' };
  if (!NOVEL_VISIBILITIES.has(visibility)) return { error: 'Phạm vi dự án không hợp lệ' };
  if (!SUPPORTED_LANGUAGES.has(sourceLanguage) || !SUPPORTED_LANGUAGES.has(targetLanguage)) {
    return { error: 'Ngôn ngữ nguồn hoặc đích không được hỗ trợ' };
  }
  const coverCheck = validateCoverUrl(coverUrl);
  if (coverCheck.error) return { error: coverCheck.error };

  return {
    title: title.trim(),
    originalTitle,
    author,
    description,
    coverUrl: coverCheck.coverUrl,
    sourceLanguage,
    targetLanguage,
    status,
    visibility,
    genreIds: Array.isArray(genreIds) ? genreIds : [],
  };
}

function parseUpdateNovelDto(body = {}) {
  const {
    title,
    originalTitle,
    author,
    description,
    coverUrl,
    sourceLanguage,
    targetLanguage,
    status,
    visibility,
    genreIds,
  } = body;

  if (status !== undefined && !NOVEL_STATUSES.has(status)) {
    return { error: 'Trạng thái truyện không hợp lệ' };
  }
  if (visibility !== undefined && !NOVEL_VISIBILITIES.has(visibility)) {
    return { error: 'Phạm vi dự án không hợp lệ' };
  }
  if (sourceLanguage !== undefined && !SUPPORTED_LANGUAGES.has(sourceLanguage)) {
    return { error: 'Ngôn ngữ nguồn không được hỗ trợ' };
  }
  if (targetLanguage !== undefined && !SUPPORTED_LANGUAGES.has(targetLanguage)) {
    return { error: 'Ngôn ngữ đích không được hỗ trợ' };
  }
  let sanitizedCoverUrl;
  if (coverUrl !== undefined) {
    const coverCheck = validateCoverUrl(coverUrl);
    if (coverCheck.error) return { error: coverCheck.error };
    sanitizedCoverUrl = coverCheck.coverUrl;
  }

  return {
    updateData: {
      ...(title !== undefined && { title }),
      ...(originalTitle !== undefined && { originalTitle }),
      ...(author !== undefined && { author }),
      ...(description !== undefined && { description }),
      ...(coverUrl !== undefined && { coverUrl: sanitizedCoverUrl }),
      ...(sourceLanguage !== undefined && { sourceLanguage }),
      ...(targetLanguage !== undefined && { targetLanguage }),
      ...(status !== undefined && { status }),
      ...(visibility !== undefined && { visibility }),
    },
    genreIds: Array.isArray(genreIds) ? genreIds : null,
  };
}

function toNovelSummaryDto(novel, user) {
  const progress = summarizeNovelProgress(novel.chapters || []);
  const { chapters: _chapters, ...novelData } = novel;
  return {
    ...novelData,
    accessRole: roleFromNovel(novel, user),
    genres: (novel.genres || []).map((item) => item.genre),
    totalChapters: novel._count?.chapters ?? 0,
    totalGlossaryTerms: novel._count?.glossaryTerms ?? 0,
    ...progress,
  };
}

function toNovelDetailDto(novel, user) {
  return {
    ...novel,
    accessRole: roleFromNovel(novel, user),
    genres: (novel.genres || []).map((g) => g.genre),
  };
}

module.exports = {
  parseCreateNovelDto,
  parseNovelQueryDto,
  parseUpdateNovelDto,
  toNovelDetailDto,
  toNovelSummaryDto,
};

