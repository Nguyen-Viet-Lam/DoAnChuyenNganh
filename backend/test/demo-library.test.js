const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectSegment } = require('../src/services/qaService');
const { DEMO_DISCLOSURE, DEMO_LIBRARY } = require('../prisma/seed-demo-library');

test('demo library is public-ready, disclosed and uses unique stable ids', () => {
  const ids = new Set();
  assert.ok(DEMO_LIBRARY.length >= 4);

  for (const novel of DEMO_LIBRARY) {
    assert.match(novel.description, new RegExp(DEMO_DISCLOSURE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(['zh', 'en'].includes(novel.sourceLanguage));
    assert.ok(novel.coverUrl.startsWith('/demo-covers/'));
    assert.ok(novel.chapters.length >= 2);
    assert.equal(ids.has(novel.id), false);
    ids.add(novel.id);

    for (const chapter of novel.chapters) {
      assert.equal(ids.has(chapter.id), false);
      ids.add(chapter.id);
      assert.ok(chapter.segments.length >= 2);
      for (const segment of chapter.segments) {
        assert.equal(ids.has(segment.id), false);
        ids.add(segment.id);
        assert.ok(segment.originalText.length >= 20);
        assert.ok(segment.translatedText.length >= 20);
        assert.equal(inspectSegment(segment, [], novel.sourceLanguage).some((issue) => issue.severity === 'ERROR'), false);
      }
    }
  }
});
