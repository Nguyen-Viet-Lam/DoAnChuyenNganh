const { summarizeNovelProgress } = require('./chapterOrdering');

const CHAPTER_STATUS_KEYS = ['DRAFT', 'TRANSLATING', 'PARTIAL', 'TRANSLATED', 'REVIEWED', 'FAILED', 'PUBLISHED'];

function summarizeOwnedProjects(novels = []) {
  const chapterStatuses = Object.fromEntries(CHAPTER_STATUS_KEYS.map((status) => [status, 0]));
  let totalChapters = 0;
  let completedSegments = 0;
  let failedSegments = 0;
  let totalSegments = 0;
  let openQaIssues = 0;

  const projects = novels.map((novel) => {
    let projectCompleted = 0;
    let projectSegments = 0;
    for (const chapter of novel.chapters || []) {
      totalChapters += 1;
      chapterStatuses[chapter.status] = (chapterStatuses[chapter.status] || 0) + 1;
      openQaIssues += chapter.qaIssues?.length || 0;
      for (const segment of chapter.segments || []) {
        totalSegments += 1;
        projectSegments += 1;
        if (segment.status === 'COMPLETED') {
          completedSegments += 1;
          projectCompleted += 1;
        }
        if (segment.status === 'FAILED') failedSegments += 1;
      }
    }
    const overview = summarizeNovelProgress(novel.chapters || []);
    return {
      id: novel.id,
      title: novel.title,
      updatedAt: novel.updatedAt,
      totalChapters: novel.chapters?.length || 0,
      progressPercent: overview.progressPercent,
      translationPhase: overview.translationPhase,
      translatingChapters: overview.translatingChapters,
      translatedChapters: overview.translatedChapters,
      reviewedChapters: overview.reviewedChapters,
      publishedChapters: overview.publishedChapters,
    };
  });

  return {
    totalNovels: novels.length,
    totalChapters,
    chapterStatuses,
    totalSegments,
    completedSegments,
    failedSegments,
    openQaIssues,
    projects,
  };
}

module.exports = { CHAPTER_STATUS_KEYS, summarizeOwnedProjects };
