import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, ChevronLeft, Library, LoaderCircle, LogIn,
  Monitor, Moon, RotateCcw, Search, Sun, X,
} from 'lucide-react';
import { genreApi, readerApi, readingProgressApi } from '../services/api';
import {
  DEFAULT_READER_PREFERENCES,
  clampFontSize,
  clampLineHeight,
  loadReaderPreferences,
  resolveReaderTheme,
  saveReaderPreferences,
} from '../utils/readerPreferences';
import { pushAppUrl, readAppUrl } from '../utils/urlState';

export default function PublicReader({ standalone = false, isAuthenticated = false, onBack, onLogin }) {
  const [novels, setNovels] = useState([]);
  const [genres, setGenres] = useState([]);
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const [query, setQuery] = useState('');
  const [genreId, setGenreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progressByNovel, setProgressByNovel] = useState({});
  const [prefs, setPrefs] = useState(() => loadReaderPreferences());
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  ));
  const lastSavedRef = useRef({ chapterId: null, percent: -1 });
  const initialSearchLoadedRef = useRef(false);

  const resolvedTheme = resolveReaderTheme(prefs.theme, systemPrefersDark);
  const isLight = resolvedTheme === 'light';

  const pageTheme = isLight
    ? 'bg-[#f4f1ea] text-[#1c2320]'
    : 'bg-[#18201d] text-[#e3e2da]';
  const cardTheme = isLight
    ? 'border-[#d3ccc0] bg-[#fbf9f5] text-[#1c2320]'
    : 'border-[#3a4943] bg-[#212b27] text-[#e3e2da]';
  const mutedText = isLight ? 'text-[#5b655f]' : 'text-[#aeb9b3]';
  const accentText = isLight ? 'text-[#285e4c]' : 'text-[#9fc7b8]';
  const surfaceBox = isLight
    ? 'border-[#d3ccc0] bg-[#ebe6dc] text-[#1c2320]'
    : 'border-[#3a4943] bg-[#18201d] text-[#e3e2da]';
  const inputClass = isLight
    ? 'min-h-11 w-full rounded-xl border border-[#cfc8bc] bg-[#fbf9f5] px-4 text-sm text-[#1c2320] placeholder-[#5b655f]/70 focus:border-[#285e4c] focus:outline-none focus:ring-1 focus:ring-[#285e4c]'
    : 'min-h-11 w-full rounded-xl border border-[#3a4943] bg-[#18201d] px-4 text-sm text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

  const updatePrefs = (updater) => {
    setPrefs((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      return saveReaderPreferences(next);
    });
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setSystemPrefersDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const syncReaderUrl = useCallback((novelId = null, chapterId = null, replace = false) => {
    const baseParams = standalone ? { reader: '1' } : { view: 'reader' };
    pushAppUrl({
      ...baseParams,
      ...(novelId ? { novel: novelId } : {}),
      ...(chapterId ? { chapter: chapterId } : {}),
    }, { replace });
  }, [standalone]);

  useEffect(() => {
    let active = true;
    const initial = readAppUrl();
    const tasks = [readerApi.getNovels(), genreApi.getGenres()];
    if (initial.novelId) tasks.push(readerApi.getNovel(initial.novelId));
    if (initial.chapterId) tasks.push(readerApi.getChapter(initial.chapterId));
    Promise.allSettled(tasks)
      .then(([novelsRes, genresRes, novelRes, chapterRes]) => {
        if (!active) return;
        if (novelsRes.status === 'fulfilled') setNovels(novelsRes.value.data.data || []);
        else setError(novelsRes.reason?.response?.data?.message || 'Không thể tải thư viện đọc');
        if (genresRes.status === 'fulfilled') setGenres(genresRes.value.data.data || []);
        if (novelRes?.status === 'fulfilled') setSelectedNovel(novelRes.value.data.data);
        if (chapterRes?.status === 'fulfilled') setSelectedChapter(chapterRes.value.data.data);
      })
      .finally(() => {
        if (active) {
          initialSearchLoadedRef.current = true;
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!initialSearchLoadedRef.current) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      readerApi.getNovels({
        q: query.trim() || undefined,
        genreId: genreId || undefined,
      })
        .then((response) => {
          if (active) setNovels(response.data.data || []);
        })
        .catch((requestError) => {
          if (active) setError(requestError.response?.data?.message || 'Không thể lọc thư viện đọc');
        });
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, genreId]);

  useEffect(() => {
    const handlePopState = async () => {
      const next = readAppUrl();
      if (!next.novelId) {
        setSelectedNovel(null);
        setSelectedChapter(null);
        return;
      }
      try {
        const novelRes = await readerApi.getNovel(next.novelId);
        setSelectedNovel(novelRes.data.data);
        if (next.chapterId) {
          const chapRes = await readerApi.getChapter(next.chapterId);
          setSelectedChapter(chapRes.data.data);
        } else {
          setSelectedChapter(null);
        }
      } catch {
        setSelectedNovel(null);
        setSelectedChapter(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    readingProgressApi.getAll()
      .then((response) => {
        if (!active) return;
        setProgressByNovel(Object.fromEntries((response.data.data || []).map((item) => [item.novelId, item])));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !selectedNovel || !selectedChapter) return undefined;
    lastSavedRef.current = { chapterId: null, percent: -1 };
    let timer;
    const savePosition = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const maximum = document.documentElement.scrollHeight - window.innerHeight;
        const rawRatio = maximum <= 0 ? 1 : window.scrollY / maximum;
        const progressPercent = rawRatio >= 0.96
          ? 100
          : Math.min(100, Math.max(0, Number((rawRatio * 100).toFixed(1))));

        const sameChapter = lastSavedRef.current.chapterId === selectedChapter.id;
        if (
          sameChapter
          && Math.abs(progressPercent - lastSavedRef.current.percent) < 1
          && !(progressPercent === 100 && lastSavedRef.current.percent < 100)
        ) {
          return;
        }

        lastSavedRef.current = { chapterId: selectedChapter.id, percent: progressPercent };
        readingProgressApi.save(selectedNovel.id, { chapterId: selectedChapter.id, progressPercent })
          .then((response) => setProgressByNovel((current) => ({ ...current, [selectedNovel.id]: response.data.data })))
          .catch(() => {});
      }, 650);
    };
    window.addEventListener('scroll', savePosition, { passive: true });
    savePosition();
    return () => { window.removeEventListener('scroll', savePosition); window.clearTimeout(timer); };
  }, [isAuthenticated, selectedNovel, selectedChapter]);

  const openNovel = async (novelId) => {
    setLoading(true);
    setError('');
    try {
      const response = await readerApi.getNovel(novelId);
      setSelectedNovel(response.data.data);
      setSelectedChapter(null);
      syncReaderUrl(novelId, null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Không thể tải thông tin truyện');
    } finally {
      setLoading(false);
    }
  };

  const openChapter = async (chapterId, resumePercent = 0) => {
    setLoading(true);
    setError('');
    try {
      const response = await readerApi.getChapter(chapterId);
      const loadedChapter = response.data.data;
      setSelectedChapter(loadedChapter);
      syncReaderUrl(loadedChapter.novel?.id || selectedNovel?.id, chapterId);
      window.setTimeout(() => {
        const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: maximum * (resumePercent / 100), behavior: 'auto' });
      }, 80);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Không thể tải chương truyện');
    } finally {
      setLoading(false);
    }
  };

  const resumeReading = async (progress) => {
    setLoading(true);
    setError('');
    try {
      const novelResponse = await readerApi.getNovel(progress.novelId);
      setSelectedNovel(novelResponse.data.data);
      const chapterResponse = await readerApi.getChapter(progress.chapterId);
      setSelectedChapter(chapterResponse.data.data);
      syncReaderUrl(progress.novelId, progress.chapterId);
      window.setTimeout(() => {
        const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: maximum * (Number(progress.progressPercent) / 100), behavior: 'auto' });
      }, 80);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Không thể mở lại vị trí đang đọc');
    } finally {
      setLoading(false);
    }
  };

  const adjacentChapter = (offset) => {
    if (!selectedNovel || !selectedChapter) return null;
    const index = selectedNovel.chapters.findIndex((chapter) => chapter.id === selectedChapter.id);
    return selectedNovel.chapters[index + offset] || null;
  };

  const goBack = () => {
    if (selectedChapter) {
      setSelectedChapter(null);
      syncReaderUrl(selectedNovel?.id, null);
    } else if (selectedNovel) {
      setSelectedNovel(null);
      syncReaderUrl(null, null);
    } else {
      onBack?.();
    }
  };

  const clearFilters = () => {
    setQuery('');
    setGenreId('');
  };

  return (
    <div className={`min-h-screen transition-colors ${pageTheme} ${standalone ? 'pt-[72px]' : ''}`}>
      {standalone && (
        <header className={`fixed inset-x-0 top-0 z-40 h-[72px] border-b ${isLight ? 'border-[#d3ccc0] bg-[#fbf9f5]' : 'border-[#3a4943] bg-[#18201d]'}`}>
          <nav className="wrap flex h-full items-center justify-between" aria-label="Điều hướng đọc truyện">
            <button type="button" onClick={onBack} className={`flex min-h-11 items-center gap-3 border-0 bg-transparent p-0 text-left ${isLight ? 'text-[#1c2320]' : 'text-[#e3e2da]'}`}>
              <span className="mark" data-mark="stack" aria-hidden="true" />
              <strong className="text-base font-medium">NovelVerse AI</strong>
            </button>
            {onLogin && (
              <button type="button" onClick={onLogin} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium ${cardTheme}`}>
                <LogIn className={`h-4 w-4 ${accentText}`} /> Đăng nhập
              </button>
            )}
          </nav>
        </header>
      )}

      <main className="wrap py-8 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={goBack} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium hover:opacity-90 ${cardTheme}`}>
            <ChevronLeft className={`h-4 w-4 ${accentText}`} />
            {selectedChapter ? 'Danh sách chương' : selectedNovel ? 'Thư viện đọc' : 'Quay lại'}
          </button>

          {selectedChapter && (
            <div
              className={`flex flex-wrap items-center gap-2 rounded-xl border p-2 text-xs ${cardTheme}`}
              role="region"
              aria-label="Tùy chỉnh hiển thị đọc"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Giảm cỡ chữ"
                  disabled={prefs.fontSize <= 16}
                  onClick={() => updatePrefs((c) => ({ ...c, fontSize: clampFontSize(c.fontSize - 1) }))}
                  className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
                >
                  A−
                </button>
                <span className={`px-1.5 tabular-nums ${mutedText}`}>{prefs.fontSize}px</span>
                <button
                  type="button"
                  aria-label="Tăng cỡ chữ"
                  disabled={prefs.fontSize >= 24}
                  onClick={() => updatePrefs((c) => ({ ...c, fontSize: clampFontSize(c.fontSize + 1) }))}
                  className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
                >
                  A+
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Giảm khoảng cách dòng"
                  disabled={prefs.lineHeight <= 1.6}
                  onClick={() => updatePrefs((c) => ({ ...c, lineHeight: clampLineHeight(c.lineHeight - 0.1) }))}
                  className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
                >
                  D−
                </button>
                <span className={`px-1 tabular-nums ${mutedText}`}>{prefs.lineHeight}</span>
                <button
                  type="button"
                  aria-label="Tăng khoảng cách dòng"
                  disabled={prefs.lineHeight >= 2.2}
                  onClick={() => updatePrefs((c) => ({ ...c, lineHeight: clampLineHeight(c.lineHeight + 0.1) }))}
                  className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
                >
                  D+
                </button>
              </div>

              <div className="flex items-center gap-1" role="group" aria-label="Chủ đề đọc">
                {[
                  ['light', 'Chế độ sáng', Sun],
                  ['dark', 'Chế độ tối', Moon],
                  ['system', 'Theo hệ thống', Monitor],
                ].map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={label}
                    aria-pressed={prefs.theme === value}
                    onClick={() => updatePrefs((c) => ({ ...c, theme: value }))}
                    className={`flex min-h-9 min-w-9 items-center justify-center rounded-lg border px-2 ${
                      prefs.theme === value
                        ? (isLight ? 'border-[#285e4c] bg-[#285e4c] text-[#fbf9f5]' : 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]')
                        : surfaceBox
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="Đặt lại cài đặt đọc mặc định"
                onClick={() => updatePrefs({ ...DEFAULT_READER_PREFERENCES })}
                className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 ${surfaceBox}`}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
              </button>
            </div>
          )}
        </div>

        {error && <p role="alert" className="mt-6 rounded-xl border border-rose-500/35 bg-[#3a2226] px-4 py-3 text-sm text-rose-200">{error}</p>}
        {loading && <div className="flex justify-center py-28"><LoaderCircle className={`h-7 w-7 animate-spin ${accentText}`} /></div>}

        {!loading && selectedChapter && (
          <article className="mx-auto max-w-3xl pb-20">
            <header className={`border-b pb-8 pt-10 ${isLight ? 'border-[#d3ccc0]' : 'border-[#3a4943]'}`}>
              <p className={`text-sm ${accentText}`}>{selectedChapter.novel.title} · Chương {selectedChapter.chapterNumber}</p>
              <h1 className="mt-3 text-3xl font-medium leading-tight tracking-tight sm:text-5xl">{selectedChapter.title}</h1>
            </header>
            <div
              style={{ fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight }}
              className="whitespace-pre-wrap py-10"
            >
              {selectedChapter.content || 'Chương này chưa có nội dung để đọc.'}
            </div>
            <nav className={`grid gap-3 border-t pt-8 sm:grid-cols-2 ${isLight ? 'border-[#d3ccc0]' : 'border-[#3a4943]'}`} aria-label="Chuyển chương">
              {adjacentChapter(-1) ? (
                <button type="button" onClick={() => openChapter(adjacentChapter(-1).id)} className={`inline-flex min-h-14 items-center gap-3 rounded-xl border px-4 text-left hover:-translate-y-0.5 ${cardTheme}`}>
                  <ArrowLeft className={`h-4 w-4 ${accentText}`} /><span><small className={`block ${mutedText}`}>Chương trước</small>{adjacentChapter(-1).title}</span>
                </button>
              ) : <span />}
              {adjacentChapter(1) && (
                <button type="button" onClick={() => openChapter(adjacentChapter(1).id)} className={`inline-flex min-h-14 items-center justify-end gap-3 rounded-xl border px-4 text-right hover:-translate-y-0.5 ${cardTheme}`}>
                  <span><small className={`block ${mutedText}`}>Chương sau</small>{adjacentChapter(1).title}</span><ArrowRight className={`h-4 w-4 ${accentText}`} />
                </button>
              )}
            </nav>
          </article>
        )}

        {!loading && selectedNovel && !selectedChapter && (
          <div className="pb-20 pt-10">
            <section className={`grid gap-8 border-b pb-10 md:grid-cols-[180px_minmax(0,1fr)] ${isLight ? 'border-[#d3ccc0]' : 'border-[#3a4943]'}`}>
              <div className={`aspect-[3/4] overflow-hidden rounded-2xl border ${cardTheme}`}>
                {selectedNovel.coverUrl ? <img src={selectedNovel.coverUrl} alt={`Bìa truyện ${selectedNovel.title}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><BookOpen className={`h-10 w-10 ${accentText}`} /></div>}
              </div>
              <div className="self-end">
                <p className={`text-sm ${accentText}`}>{selectedNovel.publishedChapters} chương đã xuất bản</p>
                <h1 className="mt-3 text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{selectedNovel.title}</h1>
                <p className={`mt-3 text-sm ${mutedText}`}>{selectedNovel.author || 'Chưa cập nhật tác giả'}</p>
                {selectedNovel.description && <p className={`mt-5 max-w-3xl text-base leading-7 ${isLight ? 'text-[#39423d]' : 'text-[#c5ccc8]'}`}>{selectedNovel.description}</p>}
                {progressByNovel[selectedNovel.id] && (
                  <button type="button" onClick={() => resumeReading(progressByNovel[selectedNovel.id])} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#9fc7b8] px-4 text-sm font-medium text-[#18201d] hover:bg-[#b6d6ca]">
                    <BookOpen className="h-4 w-4" /> Tiếp tục chương {progressByNovel[selectedNovel.id].chapter.chapterNumber} · {Math.round(Number(progressByNovel[selectedNovel.id].progressPercent))}%
                  </button>
                )}
              </div>
            </section>
            <section className="pt-10">
              <h2 className="text-2xl font-medium">Danh sách chương</h2>
              <div className="mt-6 grid gap-3">
                {selectedNovel.chapters.map((chapter) => (
                  <button key={chapter.id} type="button" onClick={() => openChapter(chapter.id)} className={`group flex min-h-16 items-center gap-4 rounded-xl border px-4 text-left hover:-translate-y-0.5 ${cardTheme}`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-sm ${surfaceBox} ${accentText}`}>{chapter.chapterNumber}</span>
                    <span className="font-medium">{chapter.title}</span>
                    <ArrowRight className={`ml-auto h-4 w-4 ${mutedText}`} />
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {!loading && !selectedNovel && !selectedChapter && (
          <div className="pb-20 pt-8">
            <div className="max-w-3xl">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#9fc7b8] text-[#18201d]"><Library className="h-5 w-5" /></span>
              <div className="mt-5"><p className={`text-sm ${accentText}`}>Nội dung công khai</p><h1 className="mt-2 text-4xl font-medium tracking-tight sm:text-5xl">Thư viện truyện đã xuất bản</h1><p className={`mt-3 max-w-2xl text-base leading-7 ${mutedText}`}>Chỉ các chương đã qua biên tập và được chủ dự án xuất bản mới xuất hiện tại đây.</p></div>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
              <div className="relative">
                <Search className={`absolute left-4 top-3.5 h-4 w-4 ${mutedText}`} />
                <input
                  className={`${inputClass} pl-11`}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tìm theo tên truyện hoặc tác giả"
                  aria-label="Tìm truyện đã xuất bản"
                />
              </div>
              <select
                className={inputClass}
                value={genreId}
                onChange={(event) => setGenreId(event.target.value)}
                aria-label="Lọc theo thể loại"
              >
                <option value="">Tất cả thể loại</option>
                {genres.map((genre) => (
                  <option key={genre.id} value={genre.id}>{genre.name}</option>
                ))}
              </select>
              {(query || genreId) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  aria-label="Xóa bộ lọc"
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-4 text-sm font-medium ${cardTheme}`}
                >
                  <X className="h-4 w-4" /> Xóa lọc
                </button>
              )}
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {novels.map((novel) => {
                const progress = progressByNovel[novel.id];
                return (
                  <article key={novel.id} className={`group flex min-h-64 flex-col rounded-2xl border p-4 text-left hover:-translate-y-0.5 ${cardTheme}`}>
                    <button type="button" onClick={() => openNovel(novel.id)} className={`flex w-full flex-1 flex-col rounded-xl text-left ${isLight ? 'bg-[#fbf9f5] text-[#1c2320]' : 'bg-[#212b27] text-[#e3e2da]'}`}>
                      <div className={`aspect-[16/10] w-full overflow-hidden rounded-xl ${isLight ? 'bg-[#ebe6dc]' : 'bg-[#18201d]'}`}>
                        {novel.coverUrl ? <img src={novel.coverUrl} alt={`Bìa truyện ${novel.title}`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center"><BookOpen className={`h-8 w-8 ${accentText}`} /></div>}
                      </div>
                      <h2 className="mt-5 text-xl font-medium">{novel.title}</h2>
                      <p className={`mt-2 text-sm ${mutedText}`}>{novel.author || 'Chưa cập nhật tác giả'}</p>
                      <p className={`mt-auto pt-5 text-xs font-medium ${accentText}`}>{novel.publishedChapters} chương đã xuất bản</p>
                    </button>
                    {progress && <button type="button" onClick={() => resumeReading(progress)} className={`mt-4 min-h-10 rounded-lg border px-3 text-sm font-medium ${surfaceBox} ${accentText}`}>Tiếp tục · {Math.round(Number(progress.progressPercent))}%</button>}
                  </article>
                );
              })}
            </div>
            {novels.length === 0 && <div className={`mt-8 rounded-2xl border border-dashed py-20 text-center ${isLight ? 'border-[#d3ccc0]' : 'border-[#3a4943]'}`}><BookOpen className={`mx-auto h-8 w-8 ${mutedText}`} /><h2 className="mt-4 text-lg font-medium">Chưa có truyện phù hợp</h2><p className={`mt-1 text-sm ${mutedText}`}>Hãy thử từ khóa khác hoặc quay lại sau khi có chương được xuất bản.</p></div>}
          </div>
        )}
      </main>
    </div>
  );
}
