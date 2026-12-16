const ALLOWED_VIEWS = new Set(['dashboard', 'reader', 'collaboration', 'library', 'editor']);
const CHAPTER_SCOPED_VIEWS = new Set(['editor', 'reader']);

export function parseAppUrl(search = '') {
  const rawSearch = String(search || '');
  const query = rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch;
  const params = new URLSearchParams(query);
  const standaloneReader = params.has('reader');
  const rawView = params.get('view');
  const view = standaloneReader ? 'reader' : (ALLOWED_VIEWS.has(rawView) ? rawView : 'library');
  const allowChapter = standaloneReader || CHAPTER_SCOPED_VIEWS.has(view);

  return {
    view,
    chapterId: allowChapter ? (params.get('chapter') || null) : null,
    novelId: view === 'reader' ? (params.get('novel') || null) : null,
    standaloneReader,
  };
}

export function readAppUrl() {
  return parseAppUrl(window.location.search);
}

export function pushAppUrl(paramsMap, { replace = false } = {}) {
  const url = new URL(window.location.href);
  url.search = '';
  for (const [key, value] of Object.entries(paramsMap)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  if (url.search === window.location.search) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', `${url.pathname}${url.search}${url.hash}`);
}
