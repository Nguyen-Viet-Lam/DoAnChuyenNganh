import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_READER_PREFERENCES,
  READER_PREFERENCES_KEY,
  loadReaderPreferences,
  resolveReaderTheme,
  sanitizeReaderPreferences,
  saveReaderPreferences,
} from '../src/utils/readerPreferences.js';

test('sanitizeReaderPreferences clamps fontSize, lineHeight and validates theme', () => {
  assert.deepEqual(
    sanitizeReaderPreferences({ theme: 'light', fontSize: 32, lineHeight: 1.2 }),
    { theme: 'light', fontSize: 24, lineHeight: 1.6 }
  );
  assert.deepEqual(
    sanitizeReaderPreferences({ theme: 'sepia', fontSize: 10, lineHeight: 2.9 }),
    { theme: 'dark', fontSize: 16, lineHeight: 2.2 }
  );
});

test('loadReaderPreferences and saveReaderPreferences handle corrupted JSON or storage errors safely', () => {
  const brokenStorage = {
    getItem() { return '{bad-json'; },
    setItem() { throw new Error('QuotaExceededError'); },
  };
  assert.deepEqual(loadReaderPreferences(brokenStorage), DEFAULT_READER_PREFERENCES);
  assert.deepEqual(saveReaderPreferences({ theme: 'system', fontSize: 20, lineHeight: 1.8 }, brokenStorage), {
    theme: 'system',
    fontSize: 20,
    lineHeight: 1.8,
  });

  const store = new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  saveReaderPreferences({ theme: 'light', fontSize: 21, lineHeight: 2.0 }, mockStorage);
  assert.ok(store.has(READER_PREFERENCES_KEY));
  assert.deepEqual(loadReaderPreferences(mockStorage), { theme: 'light', fontSize: 21, lineHeight: 2.0 });
});

test('resolveReaderTheme resolves light, dark and system modes', () => {
  assert.equal(resolveReaderTheme('light', true), 'light');
  assert.equal(resolveReaderTheme('dark', false), 'dark');
  assert.equal(resolveReaderTheme('system', true), 'dark');
  assert.equal(resolveReaderTheme('system', false), 'light');
});

