import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, ChevronLeft, Library, LoaderCircle, LogIn, Search,
} from 'lucide-react';
import { readerApi, readingProgressApi } from '../services/api';
import { pushAppUrl, readAppUrl } from '../utils/urlState';

const inputClass = 'min-h-11 w-full rounded-xl border border-[#3a4943] bg-[#18201d] px-4 text-sm text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

export default function PublicReader({ standalone = false, isAuthenticated = false, onBack, onLogin }) {
  const [novels, setNovels] = useState([]);
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progressByNovel, setProgressByNovel] = useState({});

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
    const tasks = [readerApi.getNovels()];
    if (initial.novelId) tasks.push(readerApi.getNovel(initial.novelId));
    if (initial.chapterId) tasks.push(readerApi.getChapter(initial.chapterId));
    Promise.allSettled(tasks)
      .then(([novelsRes, novelRes, chapterRes]) => {
        if (!active) return;
        if (novelsRes.status === 'fulfilled') setNovels(novelsRes.value.data.data || []);
        else setError(novelsRes.reason?.response?.data?.message || 'Không thể tải thư viện đọc');
        if (novelRes?.status === 'fulfilled') setSelectedNovel(novelRes.value.data.data);
        if (chapterRes?.status === 'fulfilled') setSelectedChapter(chapterRes.value.data.data);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
    let timer;
    const savePosition = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const maximum = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progressPercent = Math.min(100, Math.max(0, (window.scrollY / maximum) * 100));
        readingProgressApi.save(selectedNovel.id, { chapterId: selectedChapter.id, progressPercent })
          .then((response) => setProgressByNovel((current) => ({ ...current, [selectedNovel.id]: response.data.data })))
          .catch(() => {});
      }, 650);
    };
    window.addEventListener('scroll', savePosition, { passive: true });
    savePosition();
    return () => { window.removeEventListener('scroll', savePosition); window.clearTimeout(timer); };
  }, [isAuthenticated, selectedNovel, selectedChapter]);

  const filteredNovels = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi');
    if (!normalized) return novels;
    return novels.filter((novel) => [novel.title, novel.author]
      .some((value) => value?.toLocaleLowerCase('vi').includes(normalized)));
  }, [novels, query]);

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

  return (
    <div className={`min-h-screen bg-[#18201d] text-[#e3e2da] ${standalone ? 'pt-[72px]' : ''}`}>
      {standalone && (
        <header className="fixed inset-x-0 top-0 z-40 h-[72px] border-b border-[#3a4943] bg-[#18201d]">
          <nav className="wrap flex h-full items-center justify-between" aria-label="Điều hướng đọc truyện">
            <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-3 border-0 bg-transparent p-0 text-left text-[#e3e2da]">
              <span className="mark" data-mark="stack" aria-hidden="true" />
              <strong className="text-base font-medium">NovelVerse AI</strong>
            </button>
            {onLogin && (
              <button type="button" onClick={onLogin} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-sm font-medium hover:border-[#9fc7b8]/45">
                <LogIn className="h-4 w-4 text-[#9fc7b8]" /> Đăng nhập
              </button>
            )}
          </nav>
        </header>
      )}

      <main className="wrap py-10 sm:py-14">
        <button type="button" onClick={goBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-sm font-medium text-[#e3e2da] hover:border-[#9fc7b8]/45">
          <ChevronLeft className="h-4 w-4 text-[#9fc7b8]" />
          {selectedChapter ? 'Danh sách chương' : selectedNovel ? 'Thư viện đọc' : 'Quay lại'}
        </button>

        {error && <p role="alert" className="mt-6 rounded-xl border border-rose-500/35 bg-[#3a2226] px-4 py-3 text-sm text-rose-200">{error}</p>}
        {loading && <div className="flex justify-center py-28"><LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" /></div>}

        {!loading && selectedChapter && (
          <article className="mx-auto max-w-3xl pb-20">
            <header className="border-b border-[#3a4943] pb-8 pt-10">
              <p className="text-sm text-[#9fc7b8]">{selectedChapter.novel.title} · Chương {selectedChapter.chapterNumber}</p>
              <h1 className="mt-3 text-3xl font-medium leading-tight tracking-tight sm:text-5xl">{selectedChapter.title}</h1>
            </header>
            <div className="whitespace-pre-wrap py-10 text-[17px] leading-8 text-[#e3e2da] sm:text-lg sm:leading-9">
              {selectedChapter.content || 'Chương này chưa có nội dung để đọc.'}
            </div>
            <nav className="grid gap-3 border-t border-[#3a4943] pt-8 sm:grid-cols-2" aria-label="Chuyển chương">
              {adjacentChapter(-1) ? (
                <button type="button" onClick={() => openChapter(adjacentChapter(-1).id)} className="inline-flex min-h-14 items-center gap-3 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-left hover:-translate-y-0.5 hover:border-[#9fc7b8]/45">
                  <ArrowLeft className="h-4 w-4 text-[#9fc7b8]" /><span><small className="block text-[#aeb9b3]">Chương trước</small>{adjacentChapter(-1).title}</span>
                </button>
              ) : <span />}
              {adjacentChapter(1) && (
                <button type="button" onClick={() => openChapter(adjacentChapter(1).id)} className="inline-flex min-h-14 items-center justify-end gap-3 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-right hover:-translate-y-0.5 hover:border-[#9fc7b8]/45">
                  <span><small className="block text-[#aeb9b3]">Chương sau</small>{adjacentChapter(1).title}</span><ArrowRight className="h-4 w-4 text-[#9fc7b8]" />
                </button>
              )}
            </nav>
          </article>
        )}

        {!loading && selectedNovel && !selectedChapter && (
          <div className="pb-20 pt-10">
            <section className="grid gap-8 border-b border-[#3a4943] pb-10 md:grid-cols-[180px_minmax(0,1fr)]">
              <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-[#3a4943] bg-[#212b27]">
                {selectedNovel.coverUrl ? <img src={selectedNovel.coverUrl} alt={`Bìa truyện ${selectedNovel.title}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><BookOpen className="h-10 w-10 text-[#9fc7b8]" /></div>}
              </div>
              <div className="self-end">
                <p className="text-sm text-[#9fc7b8]">{selectedNovel.publishedChapters} chương đã xuất bản</p>
                <h1 className="mt-3 text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{selectedNovel.title}</h1>
                <p className="mt-3 text-sm text-[#aeb9b3]">{selectedNovel.author || 'Chưa cập nhật tác giả'}</p>
                {selectedNovel.description && <p className="mt-5 max-w-3xl text-base leading-7 text-[#c5ccc8]">{selectedNovel.description}</p>}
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
                  <button key={chapter.id} type="button" onClick={() => openChapter(chapter.id)} className="group flex min-h-16 items-center gap-4 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-left hover:-translate-y-0.5 hover:border-[#9fc7b8]/45">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#18201d] text-sm text-[#9fc7b8]">{chapter.chapterNumber}</span>
                    <span className="font-medium group-hover:text-[#9fc7b8]">{chapter.title}</span>
                    <ArrowRight className="ml-auto h-4 w-4 text-[#aeb9b3] group-hover:text-[#9fc7b8]" />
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
              <div className="mt-5"><p className="text-sm text-[#9fc7b8]">Nội dung công khai</p><h1 className="mt-2 text-4xl font-medium tracking-tight sm:text-5xl">Thư viện truyện đã xuất bản</h1><p className="mt-3 max-w-2xl text-base leading-7 text-[#aeb9b3]">Chỉ các chương đã qua biên tập và được chủ dự án xuất bản mới xuất hiện tại đây.</p></div>
            </div>
            <div className="relative mt-10 max-w-2xl"><Search className="absolute left-4 top-3.5 h-4 w-4 text-[#aeb9b3]" /><input className={`${inputClass} pl-11`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên truyện hoặc tác giả" aria-label="Tìm truyện đã xuất bản" /></div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredNovels.map((novel) => {
                const progress = progressByNovel[novel.id];
                return (
                  <article key={novel.id} className="group flex min-h-64 flex-col rounded-2xl border border-[#3a4943] bg-[#212b27] p-4 text-left hover:-translate-y-0.5 hover:border-[#9fc7b8]/50">
                    <button type="button" onClick={() => openNovel(novel.id)} className="flex w-full flex-1 flex-col rounded-xl bg-[#212b27] text-left text-[#e3e2da]">
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#18201d]">
                        {novel.coverUrl ? <img src={novel.coverUrl} alt={`Bìa truyện ${novel.title}`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center"><BookOpen className="h-8 w-8 text-[#9fc7b8]" /></div>}
                      </div>
                      <h2 className="mt-5 text-xl font-medium group-hover:text-[#9fc7b8]">{novel.title}</h2>
                      <p className="mt-2 text-sm text-[#aeb9b3]">{novel.author || 'Chưa cập nhật tác giả'}</p>
                      <p className="mt-auto pt-5 text-xs font-medium text-[#9fc7b8]">{novel.publishedChapters} chương đã xuất bản</p>
                    </button>
                    {progress && <button type="button" onClick={() => resumeReading(progress)} className="mt-4 min-h-10 rounded-lg border border-[#9fc7b8]/35 bg-[#18201d] px-3 text-sm font-medium text-[#9fc7b8] hover:border-[#9fc7b8]">Tiếp tục · {Math.round(Number(progress.progressPercent))}%</button>}
                  </article>
                );
              })}
            </div>
            {filteredNovels.length === 0 && <div className="mt-8 rounded-2xl border border-dashed border-[#3a4943] py-20 text-center"><BookOpen className="mx-auto h-8 w-8 text-[#aeb9b3]" /><h2 className="mt-4 text-lg font-medium">Chưa có truyện phù hợp</h2><p className="mt-1 text-sm text-[#aeb9b3]">Hãy thử từ khóa khác hoặc quay lại sau khi có chương được xuất bản.</p></div>}
          </div>
        )}
      </main>
    </div>
  );
}
