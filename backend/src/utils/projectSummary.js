const { roleFromNovel } = require('./permissions');
const { summarizeChapterProgress } = require('./chapterOrdering');

function formatProjectListItem(project, user) {
  const accessRole = roleFromNovel(project, user) || 'PUBLIC';
  const isMember = accessRole !== 'PUBLIC';
  const visibleChapters = isMember
    ? project.chapters
    : project.chapters.filter((chapter) => chapter.status === 'PUBLISHED');

  const segments = visibleChapters.flatMap((chapter) => chapter.segments || []);
  const progress = summarizeChapterProgress(segments);
  const chapterStatuses = visibleChapters.reduce((acc, chapter) => {
    acc[chapter.status] = (acc[chapter.status] || 0) + 1;
    return acc;
  }, {});

  return {
    id: project.id,
    title: project.title,
    author: project.author,
    description: project.description,
    coverUrl: project.coverUrl,
    status: project.status,
    visibility: project.visibility,
    sourceLanguage: project.sourceLanguage,
    targetLanguage: project.targetLanguage,
    updatedAt: project.updatedAt,
    owner: project.uploader,
    genres: (project.genres || []).map((item) => item.genre),
    accessRole,
    memberCount: (project._count?.members || 0) + 1,
    totalChapters: isMember ? (project._count?.chapters ?? visibleChapters.length) : visibleChapters.length,
    totalGlossaryTerms: isMember ? (project._count?.glossaryTerms ?? 0) : 0,
    openQaIssues: isMember
      ? visibleChapters.reduce((sum, chapter) => sum + (chapter.qaIssues?.length || 0), 0)
      : 0,
    chapterStatuses,
    ...progress,
  };
}

module.exports = { formatProjectListItem };

