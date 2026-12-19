function normalizeTranslatedText(value) {
  if (value === null || value === undefined) return '';

  return String(value)
    .normalize('NFC')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\.\s*\.\s*\./g, '…')
    .replace(/\s+…/g, '…')
    .replace(/\s+([,.;:!?%\]\)])/g, '$1')
    .replace(/([\[\(“‘])\s+/g, '$1')
    .replace(/([,;:!?])(?=[\p{L}“‘"'])/gu, '$1 ')
    .replace(/\.(?=[\p{L}“‘"'])/gu, '. ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

const MOJIBAKE_PATTERN = /(?:Ã[^\s]|Ä.|Æ.|áº|á»|â€|ï¿½|\uFFFD)/u;
const CJK_CHAR_PATTERN = /[\u3400-\u9fff]/gu;
const CJK_RUN_PATTERN = /[\u3400-\u9fff]{2,}/u;

function countCjkCharacters(value) {
  return [...String(value || '').matchAll(CJK_CHAR_PATTERN)].length;
}

function hasUntranslatedCjk(value) {
  return CJK_RUN_PATTERN.test(String(value || ''));
}

function extractNumericTokens(value, { includePercent = false } = {}) {
  const pattern = includePercent ? /\d+(?:[.,]\d+)?%?/g : /\d+(?:[.,]\d+)*/g;
  return [...new Set(String(value || '').match(pattern) || [])];
}

function findVietnameseTextProblem(value) {
  const text = String(value ?? '');
  if (!text.trim()) return 'Bản dịch rỗng';
  if (MOJIBAKE_PATTERN.test(text)) return 'Bản dịch chứa ký tự sai mã hóa UTF-8';

  const normalized = normalizeTranslatedText(text);
  if (/\p{M}/u.test(normalized)) return 'Bản dịch còn dấu Unicode bị tách khỏi chữ';
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(normalized)) {
    return 'Bản dịch chứa ký tự điều khiển không hợp lệ';
  }
  return null;
}

function prepareTranslatedText(value) {
  const normalized = normalizeTranslatedText(value);
  const problem = findVietnameseTextProblem(normalized);
  if (problem) {
    const error = new Error(problem);
    error.code = 'INVALID_TRANSLATION_TEXT';
    error.retryable = true;
    throw error;
  }
  return normalized;
}

module.exports = {
  CJK_CHAR_PATTERN,
  CJK_RUN_PATTERN,
  MOJIBAKE_PATTERN,
  countCjkCharacters,
  extractNumericTokens,
  findVietnameseTextProblem,
  hasUntranslatedCjk,
  normalizeTranslatedText,
  prepareTranslatedText,
};
