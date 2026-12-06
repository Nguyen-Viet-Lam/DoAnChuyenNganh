const test = require('node:test');
const assert = require('node:assert/strict');
const {
  findVietnameseTextProblem,
  normalizeTranslatedText,
  prepareTranslatedText,
} = require('../src/utils/textNormalization');

test('normalizes Vietnamese Unicode, spaces and punctuation', () => {
  const input = '  Co\u0301  Hoa\u0300i Châu  ,đứng trước trạm xăng .  ';
  assert.equal(normalizeTranslatedText(input), 'Có Hoài Châu, đứng trước trạm xăng.');
});

test('removes invisible spaces and preserves paragraph breaks', () => {
  const input = 'Gió\u200b thổi…\n \n  Máu khô !\n\n\nĐêm xuống.';
  assert.equal(normalizeTranslatedText(input), 'Gió thổi…\n\nMáu khô!\n\nĐêm xuống.');
});

test('normalizes spaced ellipsis without changing decimal numbers', () => {
  assert.equal(normalizeTranslatedText('Chờ . . . còn 3,14 giây.'), 'Chờ… còn 3,14 giây.');
});

test('rejects mojibake and replacement characters before saving', () => {
  assert.match(findVietnameseTextProblem('Tiáº¿ng Viá»‡t'), /UTF-8/);
  assert.match(findVietnameseTextProblem('Bản dịch bị lỗi �'), /UTF-8/);
  assert.throws(() => prepareTranslatedText('Tiáº¿ng Viá»‡t'), { code: 'INVALID_TRANSLATION_TEXT' });
});

test('accepts normalized Vietnamese prose', () => {
  const text = 'Cố Hoài Châu đứng trước trạm xăng, trời đã tối.';
  assert.equal(findVietnameseTextProblem(text), null);
  assert.equal(prepareTranslatedText(text), text);
});
