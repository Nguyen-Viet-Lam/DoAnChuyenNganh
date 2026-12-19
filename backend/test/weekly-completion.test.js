const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReadingProgressInput } = require('../src/utils/readingProgress');
const { summarizeOwnedProjects } = require('../src/utils/dashboardStats');

test('reading progress accepts a published chapter position and rounds precision', () => {
  assert.deepEqual(validateReadingProgressInput({ chapterId: 'chapter-1', progressPercent: 45.678 }), {
    chapterId: 'chapter-1',
    progressPercent: 45.68,
  });
});

test('reading progress rejects missing chapters and out-of-range percentages', () => {
  assert.ok(validateReadingProgressInput({ progressPercent: 20 }).error);
  assert.ok(validateReadingProgressInput({ chapterId: 'chapter-1', progressPercent: -1 }).error);
  assert.ok(validateReadingProgressInput({ chapterId: 'chapter-1', progressPercent: 101 }).error);
});

test('user dashboard only summarizes the supplied owned projects', () => {
  const summary = summarizeOwnedProjects([{
    id: 'novel-1', title: 'Truyện A', updatedAt: new Date('2026-12-02'), chapters: [
      { status: 'REVIEWED', qaIssues: [{ id: 'qa-1' }], segments: [{ status: 'COMPLETED' }, { status: 'FAILED' }] },
      { status: 'PUBLISHED', qaIssues: [], segments: [{ status: 'COMPLETED' }] },
    ],
  }]);
  assert.equal(summary.totalNovels, 1);
  assert.equal(summary.totalChapters, 2);
  assert.equal(summary.chapterStatuses.REVIEWED, 1);
  assert.equal(summary.chapterStatuses.PUBLISHED, 1);
  assert.equal(summary.completedSegments, 2);
  assert.equal(summary.failedSegments, 1);
  assert.equal(summary.openQaIssues, 1);
  assert.equal(summary.projects[0].progressPercent, 100);
  assert.equal(summary.projects[0].translationPhase, 'NEEDS_ATTENTION');
});

test('novel progress is chapter-weighted and exposes the current translation phase', () => {
  const { summarizeNovelProgress } = require('../src/utils/chapterOrdering');
  const mixed = summarizeNovelProgress([
    { status: 'REVIEWED', segments: [{ status: 'COMPLETED' }] },
    { status: 'TRANSLATING', segments: [{ status: 'COMPLETED' }, { status: 'PROCESSING' }] },
    { status: 'DRAFT', segments: [] },
    { status: 'DRAFT', segments: [] },
  ]);
  assert.equal(mixed.progressPercent, 38); // (1 + 0.5 + 0 + 0) / 4
  assert.equal(mixed.translationPhase, 'TRANSLATING');
  assert.equal(mixed.translatingChapters, 1);
  assert.equal(mixed.reviewedChapters, 1);

  assert.equal(summarizeNovelProgress([{ status: 'DRAFT', segments: [] }]).translationPhase, 'NOT_STARTED');
  assert.equal(summarizeNovelProgress([]).translationPhase, 'EMPTY');
  assert.equal(
    summarizeNovelProgress([{ status: 'PUBLISHED', segments: [] }, { status: 'PUBLISHED', segments: [] }]).translationPhase,
    'PUBLISHED'
  );
});
