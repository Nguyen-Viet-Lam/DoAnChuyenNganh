export const READER_PREFERENCES_KEY = 'novelverse.reader.preferences.v1';

export const DEFAULT_READER_PREFERENCES = Object.freeze({
  theme: 'dark',
  fontSize: 18,
  lineHeight: 1.9,
});

const ALLOWED_THEMES = new Set(['light', 'dark', 'system']);

export function clampFontSize(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return DEFAULT_READER_PREFERENCES.fontSize;
  return Math.min(24, Math.max(16, num));
}

export function clampLineHeight(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_READER_PREFERENCES.lineHeight;
  return Math.min(2.2, Math.max(1.6, Number(num.toFixed(1))));
}

export function sanitizeReaderPreferences(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_READER_PREFERENCES };
  }
  const theme = ALLOWED_THEMES.has(raw.theme) ? raw.theme : DEFAULT_READER_PREFERENCES.theme;
  return {
    theme,
    fontSize: clampFontSize(raw.fontSize),
    lineHeight: clampLineHeight(raw.lineHeight),
  };
}

export function loadReaderPreferences(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    if (!storage) return { ...DEFAULT_READER_PREFERENCES };
    const raw = storage.getItem(READER_PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_READER_PREFERENCES };
    return sanitizeReaderPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_READER_PREFERENCES };
  }
}

export function saveReaderPreferences(prefs, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  const clean = sanitizeReaderPreferences(prefs);
  try {
    storage?.setItem(READER_PREFERENCES_KEY, JSON.stringify(clean));
  } catch {
    // Bỏ qua lỗi quota hoặc private mode của trình duyệt
  }
  return clean;
}

export function resolveReaderTheme(theme, prefersDark = true) {
  if (theme === 'light') return 'light';
  if (theme === 'dark') return 'dark';
  return prefersDark ? 'dark' : 'light';
}

