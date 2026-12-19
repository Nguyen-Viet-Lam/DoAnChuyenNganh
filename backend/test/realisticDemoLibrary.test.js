const test = require('node:test');
const assert = require('node:assert/strict');
const { books, chapterParts, classifyExisting } = require('../prisma/seed-realistic-demo');
const { countWords } = require('../src/dto/chapter.dto');

test('realistic corpus contains complete, distinct long chapters with source attribution', () => {
  assert.equal(books.length, 4);
  assert.deepEqual(new Set(books.map((b) => b.sourceLanguage)), new Set(['zh', 'en']));
  for (const book of books) {
    assert.equal(book.chapters.length, 4);
    assert.match(book.sourceUrl, /^https:\/\/www\.gutenberg\.org\/ebooks\/\d+$/);
    assert.equal(new Set(book.chapters.map((c) => c.originalContent)).size, 4);
    for (const chapter of book.chapters) {
      assert.ok(chapter.originalContent.length >= 3000);
      const parts = chapterParts(chapter);
      assert.ok(parts.length >= 7);
      assert.equal(parts.join('').replace(/\s/g, ''), chapter.originalContent.replace(/\s/g, ''));
    }
  }
});

test('repeat seeding preserves progressed chapters and refuses to overwrite user edits', () => {
  const book = books[0];
  const current = { chapters: book.chapters.map((c) => ({ ...c, status: 'PARTIAL', segments: [{ translationSource: 'GEMINI' }] })) };
  assert.equal(classifyExisting(current, book), 'current');
  const edited = { chapters: [{ chapterNumber: 1, originalContent: 'Nội dung người dùng tự viết', status: 'DRAFT', segments: [] }] };
  assert.equal(classifyExisting(edited, book), 'edited');
});

test('Chinese word counts work without spaces, while English and empty text stay correct', () => {
  assert.ok(countWords('林夏走进了云城，看见一座钟楼。') > 1);
  assert.equal(countWords('A lighthouse in the storm.'), 5);
  assert.equal(countWords(''), 0);
});
