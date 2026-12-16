const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function validateRegistration({ email, password, displayName }) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedName = String(displayName || '').trim();

  if (!normalizedName || normalizedName.length > 80) {
    return { error: 'Tên hiển thị phải có từ 1 đến 80 ký tự' };
  }
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    return { error: 'Email không đúng định dạng' };
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return { error: 'Mật khẩu phải có từ 8 đến 128 ký tự' };
  }

  return { normalizedEmail, normalizedName };
}

function validateOtpCode(otp) {
  const clean = String(otp || '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return { error: 'Mã OTP phải gồm đúng 6 chữ số' };
  }
  return { otp: clean };
}

const MAX_TXT_SIZE_BYTES = 1024 * 1024;
const MAX_QUICK_TRANSLATION_CHARS = 5000;
const SUPPORTED_TRANSLATION_LANGUAGES = new Set(['zh', 'en', 'vi']);

function validateTxtImport({ filename, sizeBytes, content }) {
  const cleanName = String(filename || '').trim();
  if (!cleanName.toLowerCase().endsWith('.txt')) {
    return { error: 'Chỉ chấp nhận file TXT mã hóa UTF-8' };
  }
  if (Number(sizeBytes) > MAX_TXT_SIZE_BYTES) {
    return { error: 'File TXT không được lớn hơn 1 MB' };
  }
  const cleanContent = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!cleanContent) {
    return { error: 'File TXT đang rỗng' };
  }
  return { content: cleanContent };
}

function validateQuickTranslation({ text, sourceLang = 'zh', targetLang = 'vi', context = '' }) {
  const cleanText = typeof text === 'string' ? text.trim() : '';
  const cleanContext = typeof context === 'string' ? context.trim() : '';
  if (!cleanText) return { error: 'Vui lòng cung cấp văn bản cần dịch (text)' };
  if (cleanText.length > MAX_QUICK_TRANSLATION_CHARS) {
    return { error: `Văn bản dịch nhanh không được vượt quá ${MAX_QUICK_TRANSLATION_CHARS} ký tự` };
  }
  if (!SUPPORTED_TRANSLATION_LANGUAGES.has(sourceLang) || !SUPPORTED_TRANSLATION_LANGUAGES.has(targetLang)) {
    return { error: 'Ngôn ngữ chỉ hỗ trợ zh, en hoặc vi' };
  }
  if (sourceLang === targetLang) return { error: 'Ngôn ngữ nguồn và đích phải khác nhau' };
  if (cleanContext.length > 1000) return { error: 'Ngữ cảnh không được vượt quá 1000 ký tự' };
  return { text: cleanText, sourceLang, targetLang, context: cleanContext };
}

function validateCoverUrl(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { coverUrl: null };
  }
  const clean = String(value).trim();
  if (clean.length > 1000) {
    return { error: 'URL ảnh bìa không được vượt quá 1000 ký tự' };
  }
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    return { coverUrl: clean };
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { coverUrl: clean };
    }
  } catch {
    // URL malformed
  }
  return { error: 'URL ảnh bìa chỉ hỗ trợ http://, https:// hoặc đường dẫn nội bộ hợp lệ' };
}

module.exports = {
  MAX_QUICK_TRANSLATION_CHARS,
  MAX_TXT_SIZE_BYTES,
  normalizeEmail,
  validateCoverUrl,
  validateOtpCode,
  validateQuickTranslation,
  validateRegistration,
  validateTxtImport,
};
