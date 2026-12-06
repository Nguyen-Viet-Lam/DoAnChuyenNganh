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

module.exports = { findAdjacentChapter, summarizeChapterProgress };
