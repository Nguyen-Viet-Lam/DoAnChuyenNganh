const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDataset, isEligibleSegment, splitNameForNovel } = require('../src/utils/trainingDataset');

function segment(overrides = {}) {
  return {
    id: 'segment-1',
    chapterId: 'chapter-1',
    originalText: 'Đây là nội dung gốc đủ dài để dùng làm dữ liệu.',
    translatedText: 'Đây là bản dịch đã được biên tập và xác nhận.',
    status: 'COMPLETED',
    needsReview: false,
    qaIssues: [],
    chapter: {
      novelId: 'novel-1',
      status: 'REVIEWED',
      translationStyle: 'natural',
      novel: { sourceLanguage: 'zh', targetLanguage: 'vi' },
    },
    ...overrides,
  };
}

test('dataset excludes drafts, active QA errors and segments needing review', () => {
  assert.equal(isEligibleSegment(segment()), true);
  assert.equal(isEligibleSegment(segment({ needsReview: true })), false);
  assert.equal(isEligibleSegment(segment({ qaIssues: [{ severity: 'ERROR', ignored: false }] })), false);
  assert.equal(isEligibleSegment(segment({ chapter: { ...segment().chapter, status: 'TRANSLATED' } })), false);
});

test('all samples from one novel stay in one split and duplicates are removed', () => {
  const first = segment();
  const duplicate = segment({ id: 'segment-2' });
  const result = buildDataset([first, duplicate]);
  const split = splitNameForNovel('novel-1');
  assert.equal(result.total, 1);
  assert.equal(result.splits[split].length, 1);
  assert.equal(result.status, 'NOT_READY');
});
