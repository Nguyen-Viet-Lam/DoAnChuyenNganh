export function readAppUrl() {
  const params = new URLSearchParams(window.location.search);
  const standaloneReader = params.has('reader');
  const rawView = params.get('view');
  const allowedViews = new Set(['dashboard', 'reader', 'collaboration', 'library', 'editor']);
  const view = standaloneReader ? 'reader' : (allowedViews.has(rawView) ? rawView : 'library');
  return {
    view,
    chapterId: params.get('chapter') || null,
    novelId: params.get('novel') || null,
    standaloneReader,
  };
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

