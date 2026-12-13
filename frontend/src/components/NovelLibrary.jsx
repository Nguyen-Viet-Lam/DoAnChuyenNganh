import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, BookUp2, ChevronRight, FilePlus2, Image, Languages, Library,
  LoaderCircle, Pencil, Plus, Search, Trash2, Upload,
} from 'lucide-react';
import { chapterApi, genreApi, novelApi } from '../services/api';
import { splitChaptersFromTxt } from '../utils/txtChapters';

const EMPTY_NOVEL = {
  title: '', originalTitle: '', author: '', description: '', coverUrl: '', sourceLanguage: 'zh', targetLanguage: 'vi', status: 'DRAFT', visibility: 'PRIVATE', genreIds: [],
};
const EMPTY_CHAPTER = { chapterNumber: '', title: '', originalContent: '', status: 'DRAFT' };
const STATUS_LABELS = { DRAFT: 'Bản nháp', ONGOING: 'Đang thực hiện', COMPLETED: 'Hoàn thành' };
const CHAPTER_LABELS = {
  DRAFT: 'Bản nháp', TRANSLATING: 'Đang dịch', PARTIAL: 'Dịch một phần', TRANSLATED: 'Đã dịch', REVIEWED: 'Đã duyệt', FAILED: 'Lỗi', PUBLISHED: 'Đã xuất bản',
};

function Modal({ title, children, onClose }) {
  return (
    <div className="nv-modal fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#212b27] border border-[#3a4943] text-[#e3e2da] shadow-2xl">
        <div className="sticky top-0 bg-[#18201d] border-b border-[#3a4943] px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-lg font-medium tracking-tight text-[#e3e2da]">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-10 px-3 text-sm font-medium text-[#aeb9b3] hover:bg-[#212b27] hover:text-[#e3e2da] rounded-lg border border-[#3a4943]">
            Đóng
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return <label className="block text-xs font-medium text-[#aeb9b3] space-y-1.5"><span>{label}</span>{children}</label>;
}

const inputClass =
  'w-full min-h-11 rounded-xl border border-[#3a4943] bg-[#18201d] px-3.5 text-sm text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

export default function NovelLibrary({ onOpenEditor, onNotify }) {
  const [novels, setNovels] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [novelForm, setNovelForm] = useState(null);
  const [chapterForm, setChapterForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [movingChapterId, setMovingChapterId] = useState(null);
  const [publishingChapterId, setPublishingChapterId] = useState(null);
  const [detectedChapters, setDetectedChapters] = useState([]);

  const loadNovels = useCallback(async () => {
    setLoading(true);
    try {
      const response = await novelApi.getMyNovels();
      setNovels(response.data.data || []);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải danh sách truyện', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    // Initial remote collection load.
    // oxlint-disable-next-line react/set-state-in-effect
    loadNovels();
    genreApi.getGenres()
      .then((response) => setGenres(response.data.data || []))
      .catch(() => onNotify('Không thể tải danh sách thể loại', 'error'));
  }, [loadNovels, onNotify]);

  const loadChapters = async (novel) => {
    setSelectedNovel(novel);
    setChapterLoading(true);
    try {
      const response = await chapterApi.getChapters(novel.id);
      setChapters(response.data.data || []);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải danh sách chương', 'error');
    } finally {
      setChapterLoading(false);
    }
  };

  const filteredNovels = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    return novels.filter((novel) => {
      const matchesQuery = !query || [novel.title, novel.originalTitle, novel.author]
        .some((value) => value?.toLocaleLowerCase('vi').includes(query));
      const matchesStatus = !statusFilter || novel.status === statusFilter;
      const matchesGenre = !genreFilter || novel.genres?.some((genre) => genre.id === genreFilter);
      return matchesQuery && matchesStatus && matchesGenre;
    });
  }, [genreFilter, novels, search, statusFilter]);

  const saveNovel = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: novelForm.title,
        originalTitle: novelForm.originalTitle || null,
        author: novelForm.author || null,
        description: novelForm.description || null,
        coverUrl: novelForm.coverUrl || null,
        sourceLanguage: novelForm.sourceLanguage,
        targetLanguage: novelForm.targetLanguage,
        status: novelForm.status,
        visibility: novelForm.visibility,
        genreIds: novelForm.genreIds || [],
      };
      const response = novelForm.id
        ? await novelApi.updateNovel(novelForm.id, payload)
        : await novelApi.createNovel(payload);
      onNotify(novelForm.id ? 'Đã cập nhật tiểu thuyết' : 'Đã tạo tiểu thuyết');
      setNovelForm(null);
      await loadNovels();
      if (selectedNovel?.id === response.data.data?.id) setSelectedNovel(response.data.data);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể lưu tiểu thuyết', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openNovelForm = (novel = EMPTY_NOVEL) => {
    setNovelForm({
      ...novel,
      genreIds: novel.genres?.map((genre) => genre.id) || novel.genreIds || [],
    });
  };

  const removeNovel = async (novel) => {
    if (!window.confirm(`Xóa “${novel.title}” và toàn bộ chương liên quan?`)) return;
    try {
      await novelApi.deleteNovel(novel.id);
      if (selectedNovel?.id === novel.id) { setSelectedNovel(null); setChapters([]); }
      await loadNovels();
      onNotify('Đã xóa tiểu thuyết');
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể xóa tiểu thuyết', 'error');
    }
  };

  const saveChapter = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...chapterForm,
        chapterNumber: chapterForm.chapterNumber ? Number(chapterForm.chapterNumber) : undefined,
      };
      if (chapterForm.id) await chapterApi.updateChapter(chapterForm.id, payload);
      else await chapterApi.createChapter(selectedNovel.id, payload);
      setChapterForm(null);
      await loadChapters(selectedNovel);
      onNotify(chapterForm.id ? 'Đã cập nhật chương' : 'Đã tạo chương');
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể lưu chương', 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeChapter = async (chapter) => {
    if (!window.confirm(`Xóa chương ${chapter.chapterNumber}: ${chapter.title}?`)) return;
    try {
      await chapterApi.deleteChapter(chapter.id);
      await loadChapters(selectedNovel);
      onNotify('Đã xóa chương');
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể xóa chương', 'error');
    }
  };

  const editChapter = async (chapter) => {
    try {
      const response = await chapterApi.getChapter(chapter.id);
      setChapterForm(response.data.data);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải nội dung chương', 'error');
    }
  };

  const importTxt = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLocaleLowerCase().endsWith('.txt')) {
      onNotify('Chỉ chấp nhận file TXT mã hóa UTF-8', 'error');
      return;
    }
    if (file.size > 1024 * 1024) {
      onNotify('File TXT không được lớn hơn 1 MB', 'error');
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
        onNotify('File TXT đang rỗng', 'error');
        return;
      }
      const fileTitle = file.name.replace(/\.txt$/i, '').replace(/[_-]+/g, ' ').trim();
      const splitChapters = !chapterForm?.id ? splitChaptersFromTxt(content, fileTitle) : [];
      if (splitChapters.length >= 2) {
        setDetectedChapters(splitChapters.slice(0, 50));
      } else {
        setDetectedChapters([]);
      }
      setChapterForm((current) => ({
        ...current,
        title: current.title || splitChapters[0]?.title || fileTitle,
        originalContent: content.replace(/^\uFEFF/, ''),
      }));
      onNotify(
        splitChapters.length >= 2
          ? `Đã đọc ${file.name} (phát hiện ${Math.min(splitChapters.length, 50)} chương)`
          : `Đã nhập ${file.name}`
      );
    } catch {
      onNotify('Không thể đọc file TXT. Hãy lưu file bằng UTF-8 rồi thử lại.', 'error');
    }
  };

  const moveChapter = async (chapter, direction) => {
    setMovingChapterId(chapter.id);
    try {
      await chapterApi.moveChapter(selectedNovel.id, chapter.id, direction);
      await loadChapters(selectedNovel);
      onNotify(direction === 'up' ? 'Đã đưa chương lên trên' : 'Đã đưa chương xuống dưới');
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể thay đổi thứ tự chương', 'error');
    } finally {
      setMovingChapterId(null);
    }
  };

  const setPublication = async (chapter) => {
    const action = chapter.status === 'PUBLISHED' ? 'unpublish' : 'publish';
    setPublishingChapterId(chapter.id);
    try {
      await chapterApi.setPublication(chapter.id, action);
      await loadChapters(selectedNovel);
      await loadNovels();
      onNotify(action === 'publish' ? 'Đã xuất bản chương' : 'Đã gỡ xuất bản chương');
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể cập nhật trạng thái xuất bản', 'error');
    } finally {
      setPublishingChapterId(null);
    }
  };

  if (selectedNovel) {
    const canManageContent = ['OWNER', 'EDITOR'].includes(selectedNovel.accessRole);
    const canOpenEditor = ['OWNER', 'EDITOR', 'REVIEWER'].includes(selectedNovel.accessRole);
    return (
      <main className="wrap py-8">
        <div className="space-y-6">
        <button
          type="button"
          onClick={() => { setSelectedNovel(null); setChapters([]); }}
          className="min-h-10 px-3 rounded-lg border border-[#3a4943] bg-[#212b27] inline-flex items-center gap-2 text-xs font-medium text-[#e3e2da] hover:border-[#9fc7b8]/40"
        >
          <ArrowLeft className="w-4 h-4 text-[#9fc7b8]" /> Trở lại thư viện
        </button>

        <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9fc7b8]/30 bg-[#18201d] px-3 py-1 text-xs font-medium text-[#9fc7b8]">
              Quản lý chương · {selectedNovel.sourceLanguage?.toUpperCase()} → {selectedNovel.targetLanguage?.toUpperCase()}
            </span>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#e3e2da] mt-3">{selectedNovel.title}</h1>
            <p className="text-sm text-[#aeb9b3] mt-1.5">{selectedNovel.author || 'Chưa cập nhật tác giả'} · {chapters.length} chương</p>
            <div className="mt-4 flex max-w-md items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#34423d]">
                <div className="h-full rounded-full bg-[#9fc7b8] transition-[width]" style={{ width: `${selectedNovel.progressPercent || 0}%` }} />
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#9fc7b8]">{selectedNovel.progressPercent || 0}% đã dịch</span>
            </div>
          </div>
          {canManageContent && <button
            type="button"
            onClick={() => { setDetectedChapters([]); setChapterForm({ ...EMPTY_CHAPTER }); }}
            className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] px-5 text-sm font-semibold text-[#18201d] hover:bg-[#b8dacd] active:translate-y-px"
          >
            <FilePlus2 className="w-4 h-4" /> Tạo chương mới
          </button>}
        </section>

        {chapterLoading ? (
          <div className="py-24 flex justify-center"><LoaderCircle className="w-7 h-7 animate-spin text-[#9fc7b8]" /></div>
        ) : chapters.length === 0 ? (
          <div className="rounded-2xl border border-[#3a4943] bg-[#212b27] py-20 text-center">
            <BookOpen className="w-10 h-10 text-[#aeb9b3]/50 mx-auto" />
            <h2 className="text-lg font-medium text-[#e3e2da] mt-4">Truyện chưa có chương nào</h2>
            <p className="text-sm text-[#aeb9b3] mt-1">Tạo chương đầu tiên để chia đoạn, dịch bằng Gemini và chạy QA.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {chapters.map((chapter, index) => (
              <article
                key={chapter.id}
                className="group rounded-2xl border border-[#3a4943] bg-[#212b27] p-4 flex flex-col md:flex-row md:items-center gap-4 hover:border-[#9fc7b8]/45 transition-all"
              >
                <button type="button" disabled={!canOpenEditor} onClick={() => canOpenEditor && onOpenEditor(chapter.id)} className="flex-1 text-left min-w-0 disabled:cursor-default">
                  <div className="flex items-center gap-4">
                    <span className="w-11 h-11 shrink-0 rounded-xl border border-[#3a4943] bg-[#18201d] text-[#9fc7b8] flex items-center justify-center text-sm font-mono font-medium">
                      #{chapter.chapterNumber}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-medium text-[#e3e2da] truncate group-hover:text-[#9fc7b8] transition-colors">{chapter.title}</h2>
                      <p className="text-xs text-[#aeb9b3] mt-1">
                        <span className="text-[#9fc7b8]">{CHAPTER_LABELS[chapter.status] || chapter.status}</span> · {chapter.wordCount} từ
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#34423d]">
                          <div className="h-full rounded-full bg-[#9fc7b8]" style={{ width: `${chapter.progressPercent || 0}%` }} />
                        </div>
                        <span className="text-[11px] tabular-nums text-[#aeb9b3]">{chapter.completedSegments}/{chapter.totalSegments} đoạn</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#aeb9b3] ml-auto group-hover:text-[#9fc7b8] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
                {canManageContent && <div className="flex items-center gap-2 ml-14 md:ml-0">
                  <div className="flex rounded-xl border border-[#3a4943] bg-[#18201d] p-1">
                    <button
                      type="button"
                      disabled={index === 0 || movingChapterId === chapter.id}
                      onClick={() => moveChapter(chapter, 'up')}
                      aria-label={`Đưa chương ${chapter.chapterNumber} lên trên`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#aeb9b3] hover:bg-[#26312d] hover:text-[#e3e2da] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === chapters.length - 1 || movingChapterId === chapter.id}
                      onClick={() => moveChapter(chapter, 'down')}
                      aria-label={`Đưa chương ${chapter.chapterNumber} xuống dưới`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#aeb9b3] hover:bg-[#26312d] hover:text-[#e3e2da] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEditor(chapter.id)}
                    className="min-h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#18201d] bg-[#9fc7b8] hover:bg-[#b8dacd] rounded-xl"
                  >
                    Biên tập
                  </button>
                  {['REVIEWED', 'PUBLISHED'].includes(chapter.status) && <button
                    type="button"
                    disabled={publishingChapterId === chapter.id}
                    onClick={() => setPublication(chapter)}
                    className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#9fc7b8] bg-[#18201d] hover:border-[#9fc7b8]/50 border border-[#3a4943] rounded-xl disabled:opacity-50"
                  >
                    <BookUp2 className="h-3.5 w-3.5" /> {chapter.status === 'PUBLISHED' ? 'Gỡ xuất bản' : 'Xuất bản'}
                  </button>}
                  {chapter.status !== 'PUBLISHED' && <button
                    type="button"
                    onClick={() => editChapter(chapter)}
                    className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#e3e2da] bg-[#18201d] hover:border-[#4c5d56] border border-[#3a4943] rounded-xl"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Sửa
                  </button>}
                  {chapter.status !== 'PUBLISHED' && <button
                    type="button"
                    onClick={() => removeChapter(chapter)}
                    className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-rose-300 bg-[#3a2226] hover:bg-rose-500/20 border border-rose-500/25 rounded-xl"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa
                  </button>}
                </div>}
              </article>
            ))}
          </div>
        )}

        {chapterForm && (
          <Modal title={chapterForm.id ? 'Chỉnh sửa chương' : 'Tạo chương mới'} onClose={() => { setDetectedChapters([]); setChapterForm(null); }}>
            <form onSubmit={saveChapter} className="p-6 space-y-5">
              {detectedChapters.length >= 2 && !chapterForm.id && (
                <div className="flex flex-col gap-3 rounded-xl border border-[#9fc7b8]/35 bg-[#18201d] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-[#e3e2da]">
                    <p className="font-semibold text-[#9fc7b8]">Phát hiện {detectedChapters.length} chương trong file TXT</p>
                    <p className="mt-1 text-[#aeb9b3]">Có thể tách thành {detectedChapters.length} chương riêng hoặc giữ nguyên làm 1 chương.</p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        for (const item of detectedChapters) {
                          await chapterApi.createChapter(selectedNovel.id, {
                            title: item.title,
                            originalContent: item.originalContent,
                            status: 'DRAFT',
                          });
                        }
                        const count = detectedChapters.length;
                        setDetectedChapters([]);
                        setChapterForm(null);
                        await loadChapters(selectedNovel);
                        await loadNovels();
                        onNotify(`Đã nhập hàng loạt ${count} chương từ file TXT`);
                      } catch (error) {
                        onNotify(error.response?.data?.message || 'Lỗi khi nhập hàng loạt chương', 'error');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="min-h-10 shrink-0 rounded-lg bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd] disabled:opacity-60"
                  >
                    Nhập {detectedChapters.length} chương
                  </button>
                </div>
              )}
              <div className="grid sm:grid-cols-[140px_1fr] gap-4">
                <Field label="Số chương">
                  <input className={inputClass} type="number" min="1" value={chapterForm.chapterNumber} onChange={(e) => setChapterForm({ ...chapterForm, chapterNumber: e.target.value })} placeholder="Tự động" />
                </Field>
                <Field label="Tiêu đề chương">
                  <input className={inputClass} required maxLength="200" value={chapterForm.title} onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#9fc7b8]/45 bg-[#18201d] px-4 text-sm font-semibold text-[#9fc7b8] hover:border-[#9fc7b8]">
                  <Upload className="h-4 w-4" /> Nhập nội dung từ TXT
                  <input type="file" accept=".txt,text/plain" className="sr-only" onChange={importTxt} />
                </label>
                <Field label="Trạng thái">
                  <select className={inputClass} value={chapterForm.status || 'DRAFT'} onChange={(e) => setChapterForm({ ...chapterForm, status: e.target.value })}>
                    {Object.entries(CHAPTER_LABELS)
                      .filter(([value]) => !['REVIEWED', 'PUBLISHED'].includes(value) || chapterForm.status === value)
                      .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
              </div>
              <p className="text-xs text-[#aeb9b3]">File TXT mã hóa UTF-8, tối đa 1 MB. Nội dung được đưa vào ô nguyên tác để bạn kiểm tra trước khi lưu.</p>
              <Field label="Nội dung nguyên tác (tiếng Trung / tiếng Anh)">
                <textarea className={`${inputClass} min-h-64 py-3 leading-6`} required value={chapterForm.originalContent} onChange={(e) => setChapterForm({ ...chapterForm, originalContent: e.target.value })} />
              </Field>
              <button disabled={saving} className="min-h-11 w-full rounded-xl bg-[#9fc7b8] text-[#18201d] text-sm font-semibold hover:bg-[#b8dacd] disabled:opacity-60">
                {saving ? 'Đang lưu...' : 'Lưu chương'}
              </button>
            </form>
          </Modal>
        )}
        </div>
      </main>
    );
  }

  return (
    <main className="wrap py-8">
      <div className="space-y-7">
      <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9fc7b8]/30 bg-[#18201d] px-3 py-1 text-xs font-medium text-[#9fc7b8]">
            <Languages className="w-3.5 h-3.5" /> Không gian dịch thuật song ngữ
          </span>
          <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#e3e2da] mt-3">Thư viện tiểu thuyết</h1>
          <p className="text-sm sm:text-base text-[#aeb9b3] mt-2">Quản lý bản thảo, mở chương đang dịch và kiểm tra chất lượng QA tại một nơi.</p>
        </div>
        <button
          type="button"
          onClick={() => openNovelForm()}
          className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] px-5 text-sm font-semibold text-[#18201d] hover:bg-[#b8dacd] active:translate-y-px"
        >
          <Plus className="w-4 h-4" /> Tạo tiểu thuyết mới
        </button>
      </section>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_220px]">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#aeb9b3]" />
          <label className="sr-only" htmlFor="novel-search">Tìm tiểu thuyết</label>
          <input
            id="novel-search"
            className={`${inputClass} pl-10 bg-[#212b27]`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên truyện, tên gốc hoặc tác giả..."
          />
        </div>
        <label className="sr-only" htmlFor="novel-status-filter">Lọc theo trạng thái</label>
        <select id="novel-status-filter" className={`${inputClass} bg-[#212b27]`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label className="sr-only" htmlFor="novel-genre-filter">Lọc theo thể loại</label>
        <select id="novel-genre-filter" className={`${inputClass} bg-[#212b27]`} value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
          <option value="">Tất cả thể loại</option>
          {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="py-24 flex justify-center"><LoaderCircle className="w-7 h-7 animate-spin text-[#9fc7b8]" /></div>
      ) : filteredNovels.length === 0 ? (
        <div className="rounded-2xl border border-[#3a4943] bg-[#212b27] py-20 text-center">
          <Library className="w-11 h-11 text-[#aeb9b3]/50 mx-auto" />
          <h2 className="text-lg font-medium text-[#e3e2da] mt-4">Chưa có tiểu thuyết phù hợp</h2>
          <p className="text-sm text-[#aeb9b3] mt-1">Tạo một bản thảo mới hoặc thử từ khóa khác.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredNovels.map((novel) => (
            <article
              key={novel.id}
              className="group rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 flex flex-col justify-between hover:-translate-y-0.5 hover:border-[#9fc7b8]/50 transition-all shadow-[0_12px_30px_-18px_rgba(0,0,0,0.75)]"
            >
              <button type="button" onClick={() => loadChapters(novel)} className="w-full text-left bg-transparent">
                <div className="flex items-start gap-4">
                  <div className="h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-[#3a4943] bg-[#18201d]">
                    {novel.coverUrl ? (
                      <img src={novel.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[radial-gradient(circle_at_30%_20%,rgba(159,199,184,0.18),transparent_55%)] px-1 text-center">
                        <Image className="h-5 w-5 text-[#9fc7b8]/65" />
                        <span className="text-[10px] font-mono uppercase text-[#aeb9b3]/70">
                          {novel.sourceLanguage}→{novel.targetLanguage}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#9fc7b8] bg-[#18201d] border border-[#9fc7b8]/25 rounded-lg px-2.5 py-1">
                        {STATUS_LABELS[novel.status] || novel.status}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0 text-[#aeb9b3] group-hover:text-[#9fc7b8] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h2 className="text-lg font-medium leading-snug text-[#e3e2da] mt-2.5 line-clamp-2 group-hover:text-[#9fc7b8] transition-colors">{novel.title}</h2>
                    <p className="text-xs text-[#aeb9b3] mt-1 truncate">{novel.author || 'Chưa cập nhật tác giả'}</p>
                    {novel.genres?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {novel.genres.slice(0, 3).map((genre) => (
                          <span key={genre.id} className="rounded-md border border-[#3a4943] bg-[#18201d] px-2 py-0.5 text-[11px] text-[#aeb9b3]">{genre.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#2f3c37] bg-[#18201d] px-3 py-2 text-xs text-[#aeb9b3]">
                  <div className="inline-flex items-center gap-2.5">
                    <span><strong className="text-[#e3e2da] font-medium">{novel.totalChapters}</strong> chương</span>
                    <span>·</span>
                    <span><strong className="text-[#e3e2da] font-medium">{novel.totalGlossaryTerms}</strong> thuật ngữ</span>
                  </div>
                  <span className="text-[11px] font-semibold tabular-nums text-[#9fc7b8]">{novel.progressPercent || 0}%</span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#34423d]">
                  <div className="h-full rounded-full bg-[#9fc7b8]" style={{ width: `${novel.progressPercent || 0}%` }} />
                </div>
              </button>
              {novel.accessRole === 'OWNER' && <div className="mt-4 pt-3.5 border-t border-[#3a4943] flex gap-2">
                <button
                  type="button"
                  onClick={() => openNovelForm(novel)}
                  className="min-h-10 flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#e3e2da] bg-[#18201d] hover:border-[#4c5d56] border border-[#3a4943] rounded-xl"
                >
                  <Pencil className="w-3.5 h-3.5" /> Sửa
                </button>
                <button
                  type="button"
                  onClick={() => removeNovel(novel)}
                  className="min-h-10 flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-rose-300 bg-[#3a2226] hover:bg-rose-500/20 border border-rose-500/25 rounded-xl"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa
                </button>
              </div>}
            </article>
          ))}
        </div>
      )}

      {novelForm && (
        <Modal title={novelForm.id ? 'Chỉnh sửa tiểu thuyết' : 'Tạo tiểu thuyết mới'} onClose={() => setNovelForm(null)}>
          <form onSubmit={saveNovel} className="p-6 space-y-5">
            <Field label="Tên tiểu thuyết">
              <input className={inputClass} required maxLength="200" value={novelForm.title} onChange={(e) => setNovelForm({ ...novelForm, title: e.target.value })} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Tên nguyên tác">
                <input className={inputClass} value={novelForm.originalTitle || ''} onChange={(e) => setNovelForm({ ...novelForm, originalTitle: e.target.value })} />
              </Field>
              <Field label="Tác giả">
                <input className={inputClass} value={novelForm.author || ''} onChange={(e) => setNovelForm({ ...novelForm, author: e.target.value })} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_120px] sm:items-end">
              <Field label="URL ảnh bìa">
                <input className={inputClass} type="url" value={novelForm.coverUrl || ''} onChange={(e) => setNovelForm({ ...novelForm, coverUrl: e.target.value })} placeholder="https://..." />
              </Field>
              <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#3a4943] bg-[#18201d]">
                {novelForm.coverUrl ? (
                  <img src={novelForm.coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center"><Image className="h-6 w-6 text-[#aeb9b3]" /></div>
                )}
              </div>
            </div>
            <Field label="Mô tả tóm tắt">
              <textarea className={`${inputClass} min-h-28 py-3`} value={novelForm.description || ''} onChange={(e) => setNovelForm({ ...novelForm, description: e.target.value })} />
            </Field>
            <fieldset>
              <legend className="text-xs font-medium text-[#aeb9b3]">Thể loại</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {genres.map((genre) => {
                  const checked = novelForm.genreIds?.includes(genre.id);
                  return (
                    <label key={genre.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm ${checked ? 'border-[#9fc7b8]/60 bg-[#9fc7b8]/10 text-[#e3e2da]' : 'border-[#3a4943] bg-[#18201d] text-[#aeb9b3]'}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNovelForm((current) => ({
                          ...current,
                          genreIds: checked
                            ? current.genreIds.filter((id) => id !== genre.id)
                            : [...current.genreIds, genre.id],
                        }))}
                        className="h-4 w-4 accent-[#9fc7b8]"
                      />
                      {genre.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Ngôn ngữ gốc">
                <select className={inputClass} value={novelForm.sourceLanguage} onChange={(e) => setNovelForm({ ...novelForm, sourceLanguage: e.target.value })}>
                  <option value="zh">Tiếng Trung</option>
                  <option value="en">Tiếng Anh</option>
                </select>
              </Field>
              <Field label="Ngôn ngữ đích">
                <select className={inputClass} value={novelForm.targetLanguage} onChange={(e) => setNovelForm({ ...novelForm, targetLanguage: e.target.value })}>
                  <option value="vi">Tiếng Việt</option>
                </select>
              </Field>
              <Field label="Trạng thái">
                <select className={inputClass} value={novelForm.status} onChange={(e) => setNovelForm({ ...novelForm, status: e.target.value })}>
                  <option value="DRAFT">Bản nháp</option>
                  <option value="ONGOING">Đang thực hiện</option>
                  <option value="COMPLETED">Hoàn thành</option>
                </select>
              </Field>
              <Field label="Phạm vi dự án">
                <select className={inputClass} value={novelForm.visibility || 'PRIVATE'} onChange={(e) => setNovelForm({ ...novelForm, visibility: e.target.value })}>
                  <option value="PRIVATE">Riêng tư</option>
                  <option value="TEAM">Nội bộ nhóm</option>
                  <option value="PUBLIC">Công khai</option>
                </select>
              </Field>
            </div>
            <button disabled={saving} className="min-h-11 w-full rounded-xl bg-[#9fc7b8] text-[#18201d] text-sm font-semibold hover:bg-[#b8dacd] disabled:opacity-60">
              {saving ? 'Đang lưu...' : 'Lưu tiểu thuyết'}
            </button>
          </form>
        </Modal>
      )}
      </div>
    </main>
  );
}
