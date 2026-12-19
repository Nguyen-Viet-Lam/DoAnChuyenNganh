import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_READER_PREFERENCES,
  clampFontSize,
  clampLineHeight,
  loadReaderPreferences,
  resolveReaderTheme,
  saveReaderPreferences,
} from '../utils/readerPreferences';

export function useReaderPreferences() {
  const [prefs, setPrefs] = useState(() => loadReaderPreferences());
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setSystemPrefersDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const updatePrefs = useCallback((updater) => {
    setPrefs((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      return saveReaderPreferences(next);
    });
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(saveReaderPreferences({ ...DEFAULT_READER_PREFERENCES }));
  }, []);

  const resolvedTheme = resolveReaderTheme(prefs.theme, systemPrefersDark);

  return {
    prefs,
    resolvedTheme,
    isLight: resolvedTheme === 'light',
    updatePrefs,
    resetPrefs,
    clampFontSize,
    clampLineHeight,
  };
}

