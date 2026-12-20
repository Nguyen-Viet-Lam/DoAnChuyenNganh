const { toEditorPayloadDto } = require('../dto/editor.dto');
const chapterRepository = require('../repositories/chapter.repository');
const segmentRepository = require('../repositories/segment.repository');
const { createHttpError } = require('../utils/appError');
const { canAccessWorkspace, canEditNovel } = require('../utils/permissions');
const { getChapterMutationBlock, refreshChapter, summarizeSegments } = require('./chapterStateService');
const { evaluateTranslationQuality } = require('./qualityGateService');
const { listQaIssues, runQaForChapter } = require('./qaService');

async function getChapterEditorData(chapterId, user) {
  const chapter = await chapterRepository.findChapterForEditor(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương truyện');
  }
  if (!canAccessWorkspace(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem chương này');
  }

  const segments = chapter.segments || [];
  const summary = summarizeSegments(segments);
  const qa = await listQaIssues(chapter.id);

  return toEditorPayloadDto({ chapter, segments, summary, qa });
}

async function updateSegmentTranslation({ segmentId, translatedText, needsReview, expectedDate, user }) {
  const segment = await segmentRepository.findSegmentWithNovelAccess(segmentId);
  if (!segment) {
    throw createHttpError(404, 'Không tìm thấy đoạn dịch');
  }
  if (!canEditNovel(segment.chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền chỉnh sửa đoạn này');
  }
  const mutationBlock = getChapterMutationBlock(segment.chapter.status);
  if (mutationBlock) {
    throw createHttpError(409, mutationBlock);
  }

  const updateData = {};
  if (translatedText !== undefined) {
    const trimmed = translatedText.trim();
    updateData.translatedText = translatedText;
    updateData.status = trimmed ? 'COMPLETED' : 'PENDING';
    updateData.errorMessage = null;
    updateData.translationSource = 'USER';

    if (trimmed) {
      const evaluation = evaluateTranslationQuality({
        sourceText: segment.originalText,
        translatedText,
        glossaryTerms: segment.chapter?.novel?.glossaryTerms || [],
        sourceLanguage: segment.chapter?.novel?.sourceLanguage || 'zh',
        targetLanguage: segment.chapter?.novel?.targetLanguage || 'vi',
        profile: segment.qualityDetails?.profile || 'balanced',
      });
      updateData.qualityScore = evaluation.score;
      updateData.qualityDetails = { ...evaluation, decision: 'USER_EDITED' };
      if (needsReview === undefined) {
        updateData.needsReview = Boolean(evaluation.needsReview);
      }
    } else {
      updateData.qualityScore = null;
      updateData.qualityDetails = null;
      if (needsReview === undefined) {
        updateData.needsReview = true;
      }
    }
  }
  if (needsReview !== undefined) {
    updateData.needsReview = Boolean(needsReview);
  }

  const applied = await segmentRepository.updateSegmentOptimistic({
    id: segmentId,
    expectedDate,
    data: updateData,
  });
  if (!applied) {
    const latest = await segmentRepository.findSegmentById(segmentId);
    throw createHttpError(
      409,
      'Đoạn này vừa được cập nhật ở nơi khác. Đã tải bản mới nhất để tránh ghi đè.',
      { code: 'SEGMENT_CONFLICT', data: latest }
    );
  }

  const updated = await segmentRepository.findSegmentById(segmentId);
  const state = await refreshChapter(segment.chapterId);
  const qa = await runQaForChapter(segment.chapterId);

  return {
    message: 'Lưu bản dịch đoạn thành công',
    data: updated,
    chapter: state.chapter,
    summary: state.summary,
    qa: qa ? { issues: qa.issues, summary: qa.summary } : null,
  };
}

async function toggleSegmentReview(segmentId, user) {
  const segment = await segmentRepository.findSegmentWithNovelAccess(segmentId);
  if (!segment) {
    throw createHttpError(404, 'Không tìm thấy đoạn');
  }
  if (!canEditNovel(segment.chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền thao tác');
  }
  const mutationBlock = getChapterMutationBlock(segment.chapter.status);
  if (mutationBlock) {
    throw createHttpError(409, mutationBlock);
  }

  const updated = await segmentRepository.updateSegmentById(segmentId, {
    needsReview: !segment.needsReview,
  });

  return {
    message: updated.needsReview ? 'Đã đánh dấu cần xem lại' : 'Đã bỏ đánh dấu cần xem lại',
    data: updated,
  };
}

async function completeChapterReview({ chapterId, force, user }) {
  const chapter = await chapterRepository.findChapterForCompleteReview(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương truyện');
  }
  if (!canEditNovel(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền duyệt chương này');
  }
  const mutationBlock = getChapterMutationBlock(chapter.status);
  if (mutationBlock) {
    throw createHttpError(409, mutationBlock);
  }

  const segments = chapter.segments || [];
  if (segments.length === 0) {
    throw createHttpError(400, 'Chương chưa có đoạn nào để hoàn tất biên tập');
  }

  const uncompleted = segments.filter((s) => s.status !== 'COMPLETED' || !s.translatedText?.trim());
  if (uncompleted.length > 0) {
    throw createHttpError(
      400,
      `Còn ${uncompleted.length} đoạn chưa hoàn thành bản dịch. Vui lòng hoàn tất trước khi duyệt.`
    );
  }

  const flagged = segments.filter((s) => s.needsReview);
  if (flagged.length > 0 && !force) {
    throw createHttpError(
      400,
      `Còn ${flagged.length} đoạn đang được đánh dấu "Cần xem lại". Hãy xử lý hoặc chọn xác nhận bỏ qua để duyệt.`,
      { flaggedCount: flagged.length }
    );
  }

  const qa = await runQaForChapter(chapter.id);
  const blockingIssues = qa.issues.filter((issue) => issue.severity === 'ERROR' && !issue.ignored);
  if (blockingIssues.length > 0) {
    throw createHttpError(
      400,
      `Còn ${blockingIssues.length} lỗi QA bắt buộc phải sửa trước khi duyệt chương.`,
      { qaSummary: qa.summary }
    );
  }

  const fullTranslation = segments.map((s) => s.translatedText || '').join('\n\n');
  const updatedChapter = await chapterRepository.completeChapterReview(chapterId, fullTranslation);

  return {
    message: 'Đã xác nhận hoàn tất biên tập chương thành công',
    data: updatedChapter,
  };
}

module.exports = {
  completeChapterReview,
  getChapterEditorData,
  toggleSegmentReview,
  updateSegmentTranslation,
};

