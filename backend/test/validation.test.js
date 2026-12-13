const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_QUICK_TRANSLATION_CHARS,
  MAX_TXT_SIZE_BYTES,
  normalizeEmail,
  validateCoverUrl,
  validateQuickTranslation,
  validateRegistration,
  validateTxtImport,
} = require('../src/utils/validation');

test('normalizeEmail trims and lowercases email addresses', () => {
  assert.equal(normalizeEmail('  Lam@Example.COM '), 'lam@example.com');
});

test('validateRegistration rejects malformed email and weak password', () => {
  assert.match(validateRegistration({ email: 'invalid', password: '12345678', displayName: 'Lâm' }).error, /Email/);
  assert.match(validateRegistration({ email: 'lam@example.com', password: '123', displayName: 'Lâm' }).error, /Mật khẩu/);
});

test('validateRegistration returns normalized fields for valid input', () => {
  assert.deepEqual(
    validateRegistration({ email: ' LAM@EXAMPLE.COM ', password: 'mat-khau-an-toan', displayName: '  Lâm  ' }),
    { normalizedEmail: 'lam@example.com', normalizedName: 'Lâm' }
  );
});

test('validateTxtImport enforces .txt extension, 1 MB cap and non-empty UTF-8 content', () => {
  assert.match(validateTxtImport({ filename: 'chap1.docx', sizeBytes: 100, content: 'abc' }).error, /TXT/);
  assert.match(validateTxtImport({ filename: 'chap1.txt', sizeBytes: MAX_TXT_SIZE_BYTES + 1, content: 'abc' }).error, /1 MB/);
  assert.match(validateTxtImport({ filename: 'chap1.txt', sizeBytes: 10, content: '   \n ' }).error, /rỗng/);
  assert.deepEqual(validateTxtImport({ filename: 'chap1.txt', sizeBytes: 24, content: '\uFEFFNội dung chương 1' }), {
    content: 'Nội dung chương 1',
  });
});

test('validateQuickTranslation limits paid AI input and normalizes safe values', () => {
  assert.match(validateQuickTranslation({ text: ' ' }).error, /cung cấp/);
  assert.match(validateQuickTranslation({ text: 'a'.repeat(MAX_QUICK_TRANSLATION_CHARS + 1) }).error, /5000/);
  assert.match(validateQuickTranslation({ text: 'Hello', sourceLang: 'fr', targetLang: 'vi' }).error, /zh, en hoặc vi/);
  assert.match(validateQuickTranslation({ text: 'Hello', sourceLang: 'en', targetLang: 'en' }).error, /phải khác/);
  assert.deepEqual(
    validateQuickTranslation({ text: '  Hello  ', sourceLang: 'en', targetLang: 'vi', context: '  Chapter one  ' }),
    { text: 'Hello', sourceLang: 'en', targetLang: 'vi', context: 'Chapter one' }
  );
});

test('validateCoverUrl permits safe relative, http and https URLs while blocking unsafe schemes', () => {
  assert.deepEqual(validateCoverUrl(''), { coverUrl: null });
  assert.deepEqual(validateCoverUrl('/demo-covers/book.svg'), { coverUrl: '/demo-covers/book.svg' });
  assert.deepEqual(validateCoverUrl('https://cdn.example.com/cover.jpg'), { coverUrl: 'https://cdn.example.com/cover.jpg' });
  assert.match(validateCoverUrl('javascript:alert(1)').error, /URL ảnh bìa/);
  assert.match(validateCoverUrl('data:text/html,<script>').error, /URL ảnh bìa/);
  assert.match(validateCoverUrl('//evil.example/cover.png').error, /URL ảnh bìa/);
});
