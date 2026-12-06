const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
  getPublicationTarget,
  formatPublicNovel,
} = require('../src/utils/publicContent');

test('publication only allows reviewed chapters and supports explicit unpublish', () => {
  assert.equal(getPublicationTarget('REVIEWED', 'publish'), 'PUBLISHED');
  assert.equal(getPublicationTarget('TRANSLATED', 'publish'), null);
  assert.equal(getPublicationTarget('DRAFT', 'publish'), null);
  assert.equal(getPublicationTarget('PUBLISHED', 'unpublish'), 'REVIEWED');
  assert.equal(getPublicationTarget('REVIEWED', 'unpublish'), null);
});

test('public selects never expose source, draft, glossary or ownership data', () => {
  const serialized = JSON.stringify({
    PUBLIC_NOVEL_LIST_SELECT,
    PUBLIC_CHAPTER_LIST_SELECT,
    PUBLIC_CHAPTER_READ_SELECT,
  });
  for (const privateField of ['originalContent', 'originalText', 'uploaderId', 'members', 'glossaryTerms', 'segments']) {
    assert.equal(serialized.includes(privateField), false, `${privateField} must not be selected`);
  }
  assert.equal(PUBLIC_CHAPTER_READ_SELECT.translatedContent, true);
});

test('public novel formatting flattens genres and published chapter count', () => {
  const formatted = formatPublicNovel({
    id: 'novel-1',
    genres: [{ genre: { id: 'genre-1', name: 'Kiếm hiệp' } }],
    _count: { chapters: 3 },
  });
  assert.deepEqual(formatted.genres, [{ id: 'genre-1', name: 'Kiếm hiệp' }]);
  assert.equal(formatted.publishedChapters, 3);
  assert.equal(formatted._count, undefined);
});
