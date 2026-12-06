const test = require('node:test');
const assert = require('node:assert/strict');
const { findAdjacentChapter, summarizeChapterProgress } = require('../src/utils/chapterOrdering');

test('findAdjacentChapter resolves the chapter before or after the selected chapter', () => {
  const chapters = [
    { id: 'a', chapterNumber: 1 },
    { id: 'b', chapterNumber: 2 },
    { id: 'c', chapterNumber: 3 },
  ];

  assert.equal(findAdjacentChapter(chapters, 'b', 'up').id, 'a');
  assert.equal(findAdjacentChapter(chapters, 'b', 'down').id, 'c');
  assert.equal(findAdjacentChapter(chapters, 'a', 'up'), null);
});

test('summarizeChapterProgress only counts completed segments', () => {
  assert.deepEqual(summarizeChapterProgress([]), {
    totalSegments: 0,
    completedSegments: 0,
    progressPercent: 0,
  });
  assert.deepEqual(summarizeChapterProgress([
    { status: 'COMPLETED' },
    { status: 'FAILED' },
    { status: 'COMPLETED' },
  ]), {
    totalSegments: 3,
    completedSegments: 2,
    progressPercent: 67,
  });
});
