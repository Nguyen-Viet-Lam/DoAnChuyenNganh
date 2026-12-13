const test = require('node:test');
const assert = require('node:assert/strict');
const {
  deriveChapterStatus,
  getChapterMutationBlock,
  summarizeSegments,
} = require('../src/services/chapterStateService');

test('empty translations stay pending in chapter progress', () => {
  const segments = [
    { status: 'COMPLETED', needsReview: false },
    { status: 'PENDING', needsReview: true },
  ];
  assert.equal(deriveChapterStatus(segments), 'PARTIAL');
  assert.deepEqual(summarizeSegments(segments), {
    total: 2,
    completed: 1,
    failed: 0,
    pending: 1,
    processing: 0,
    needsReview: 1,
    percent: 50,
  });
});

test('all completed segments produce translated status', () => {
  assert.equal(deriveChapterStatus([{ status: 'COMPLETED' }, { status: 'COMPLETED' }]), 'TRANSLATED');
});

test('deriveChapterStatus handles FAILED, PROCESSING and DRAFT states accurately', () => {
  assert.equal(deriveChapterStatus([{ status: 'FAILED' }, { status: 'PENDING' }]), 'FAILED');
  assert.equal(deriveChapterStatus([{ status: 'PROCESSING' }, { status: 'PENDING' }]), 'TRANSLATING');
  assert.equal(deriveChapterStatus([{ status: 'PENDING' }]), 'DRAFT');
  assert.equal(deriveChapterStatus([]), 'DRAFT');
});

test('published chapters must be unpublished before their translation can change', () => {
  assert.match(getChapterMutationBlock('PUBLISHED'), /gỡ xuất bản/);
  assert.equal(getChapterMutationBlock('REVIEWED'), null);
  assert.equal(getChapterMutationBlock('TRANSLATED'), null);
});
