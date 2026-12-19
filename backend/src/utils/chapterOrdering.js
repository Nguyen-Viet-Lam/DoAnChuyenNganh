function findAdjacentChapter(chapters, chapterId, direction) {
  if (!['up', 'down'].includes(direction)) {
    throw new Error('DIRECTION_INVALID');
  }

  const index = chapters.findIndex((chapter) => chapter.id === chapterId);
  if (index === -1) throw new Error('CHAPTER_NOT_FOUND');

  const adjacentIndex = direction === 'up' ? index - 1 : index + 1;
  return chapters[adjacentIndex] || null;
}

function summarizeChapterProgress(segments = []) {
  const totalSegments = segments.length;
  const completedSegments = segments.filter((segment) => segment.status === 'COMPLETED').length;

  return {
    totalSegments,
    completedSegments,
    progressPercent: totalSegments === 0 ? 0 : Math.round((completedSegments / totalSegments) * 100),
  };
}

const DONE_CHAPTER_STATUSES = new Set(['TRANSLATED', 'REVIEWED', 'PUBLISHED']);
const REVIEW_DONE_STATUSES = new Set(['REVIEWED', 'PUBLISHED']);

/**
 * Tiến độ theo CHƯƠNG (không chỉ theo đoạn): chương chưa được chia đoạn vẫn tính là 0%,
 * nên truyện 10 chương mới dịch 1 chương sẽ hiển thị ~10% thay vì 100%.
 * Trả thêm phase để giao diện biết dự án đang ở giai đoạn nào.
 */
function summarizeNovelProgress(chapters = []) {
  const chapterStatuses = {};
  let progressSum = 0;
  let totalSegments = 0;
  let completedSegments = 0;
  let failedSegments = 0;
  let processingSegments = 0;

  for (const chapter of chapters) {
    chapterStatuses[chapter.status] = (chapterStatuses[chapter.status] || 0) + 1;
    const segments = chapter.segments || [];
    const completed = segments.filter((segment) => segment.status === 'COMPLETED').length;
    totalSegments += segments.length;
    completedSegments += completed;
    failedSegments += segments.filter((segment) => segment.status === 'FAILED').length;
    processingSegments += segments.filter((segment) => segment.status === 'PROCESSING').length;

    if (REVIEW_DONE_STATUSES.has(chapter.status)) progressSum += 1;
    else if (segments.length > 0) progressSum += completed / segments.length;
    else if (DONE_CHAPTER_STATUSES.has(chapter.status)) progressSum += 1;
  }

  const totalChapters = chapters.length;
  const count = (...keys) => keys.reduce((sum, key) => sum + (chapterStatuses[key] || 0), 0);
  const translatingChapters = count('TRANSLATING') + (processingSegments > 0 && !count('TRANSLATING') ? 1 : 0);
  const translatedChapters = count('TRANSLATED', 'REVIEWED', 'PUBLISHED');
  const reviewedChapters = count('REVIEWED', 'PUBLISHED');
  const publishedChapters = count('PUBLISHED');
  const draftChapters = count('DRAFT');
  const failedChapters = count('FAILED');

  let phase = 'IN_PROGRESS';
  if (totalChapters === 0) phase = 'EMPTY';
  else if (count('TRANSLATING') > 0 || processingSegments > 0) phase = 'TRANSLATING';
  else if (failedChapters > 0 || failedSegments > 0) phase = 'NEEDS_ATTENTION';
  else if (publishedChapters === totalChapters) phase = 'PUBLISHED';
  else if (reviewedChapters === totalChapters) phase = 'READY_TO_PUBLISH';
  else if (translatedChapters === totalChapters) phase = 'REVIEWING';
  else if (draftChapters === totalChapters) phase = 'NOT_STARTED';

  return {
    totalSegments,
    completedSegments,
    failedSegments,
    progressPercent: totalChapters === 0 ? 0 : Math.round((progressSum / totalChapters) * 100),
    chapterStatuses,
    translationPhase: phase,
    translatingChapters,
    translatedChapters,
    reviewedChapters,
    publishedChapters,
    draftChapters,
    failedChapters,
  };
}

module.exports = { findAdjacentChapter, summarizeChapterProgress, summarizeNovelProgress };
