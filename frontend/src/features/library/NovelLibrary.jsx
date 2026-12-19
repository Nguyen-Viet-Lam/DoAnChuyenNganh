import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Languages, Library, LoaderCircle, Plus, Search, X } from 'lucide-react';
import { chapterApi } from '../../api/chapter.api';
import { genreApi } from '../../api/genre.api';
import { novelApi } from '../../api/novel.api';
import { NOVEL_STATUS_LABELS, UI_INPUT_CLASS } from '../../config/constants';
import { splitChaptersFromTxt } from '../../utils/txtChapters';
import ChapterFormModal from './ChapterFormModal';
import ChapterListView from './ChapterListView';
import NovelCard from './NovelCard';
import NovelFormModal from './NovelFormModal';
import './novel-library.css';

const EMPTY_NOVEL = {
  title: '',
  originalTitle: '',
  author: '',
  description: '',
  coverUrl: '',
  sourceLanguage: 'zh',
  targetLanguage: 'vi',
  status: 'ONGOING',
  visibility: 'PRIVATE',
  genreIds: [],
};

const EMPTY_CHAPTER = {
  chapterNumber: '',
  title: '',
  originalContent: '',
  status: 'DRAFT',
};

export default function NovelLibrary({ onOpenEditor, onNotify }) {
  const [novels, setNovels] = useState([]);
  const [genres, setGenres] = useState([]);
  const [selectedNovel, setSelectedNovel] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [novelForm, setNovelForm] = useState(null);
  const [chapterForm, setChapterForm] = useState(null);
  const [detectedChapters, setDetectedChapters] = useState([]);
  const [saving, setSaving] = useState(false);
  const [movingChapterId, setMovingChapterId] = useState(null);
  const [publishingChapterId, setPublishingChapterId] = useState(null);

  const loadNovels = useCallback(async () => {
    setLoading(true);
    try {
      const [novelsRes, genresRes] = await Promise.all([novelApi.getNovels({ limit: 100 }), genreApi.getGenres()]);
      setNovels(novelsRes.data.data || []);
      setGenres(genresRes.data.data || []);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải thư viện truyện', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    // Initial remote library and genre load.
    // oxlint-disable-next-line react/set-state-in-effect
    loadNovels();
  }, [loadNovels]);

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

  const openNovelForm = (novel = EMPTY_NOVEL) => {
    setNovelForm({
      ...novel,
      genreIds: novel.genres?.map((genre) => genre.id) || novel.genreIds || [],
    });
  };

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

  const removeNovel = async (novel) => {
    if (!window.confirm(`Xóa “${novel.title}” và toàn bộ chương liên quan?`)) return;
    try {
      await novelApi.deleteNovel(novel.id);
      if (selectedNovel?.id === novel.id) {
        setSelectedNovel(null);
        setChapters([]);
      }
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
      setDetectedChapters(splitChapters.length >= 2 ? splitChapters.slice(0, 50) : []);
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

  const batchImportDetectedChapters = async () => {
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
    return (
      <>
        <ChapterListView
          selectedNovel={selectedNovel}
          chapters={chapters}
          chapterLoading={chapterLoading}
          movingChapterId={movingChapterId}
          publishingChapterId={publishingChapterId}
          onBack={() => { setSelectedNovel(null); setChapters([]); }}
          onCreateChapter={() => { setDetectedChapters([]); setChapterForm({ ...EMPTY_CHAPTER }); }}
          onOpenEditor={onOpenEditor}
          onMoveChapter={moveChapter}
          onSetPublication={setPublication}
          onEditChapter={editChapter}
          onRemoveChapter={removeChapter}
        />
        {chapterForm && (
          <ChapterFormModal
            chapterForm={chapterForm}
            detectedChapters={detectedChapters}
            saving={saving}
            onChange={setChapterForm}
            onImportTxt={importTxt}
            onBatchImport={batchImportDetectedChapters}
            onSubmit={saveChapter}
            onClose={() => { setDetectedChapters([]); setChapterForm(null); }}
          />
        )}
      </>
    );
  }

  return (
    <main className="nv-library wrap py-8">
      <div className="space-y-7">
        <section className="nv-library-hero nv-library-glass flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="min-w-0 max-w-2xl">
            <span className="nv-library-eyebrow inline-flex items-center gap-1.5 text-xs font-medium text-[#b9dcca]">
              <Languages className="w-3.5 h-3.5" /> Không gian dịch thuật song ngữ
            </span>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#e3e2da] mt-3">Thư viện tiểu thuyết</h1>
            <p className="text-sm sm:text-base text-[#aeb9b3] mt-2">Quản lý bản thảo, mở chương đang dịch và kiểm tra chất lượng QA tại một nơi.</p>
          </div>
          <button
            type="button"
            onClick={() => openNovelForm()}
            className="nv-library-create min-h-11 inline-flex shrink-0 items-center justify-center gap-2 px-5 text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Tạo tiểu thuyết mới
          </button>
        </section>

        <section className="nv-library-filters nv-library-glass" aria-label="Tìm kiếm và lọc tiểu thuyết">
          <div className="nv-library-filter-grid">
            <div className="nv-library-field nv-library-search-field">
              <label htmlFor="novel-search">Tìm tiểu thuyết</label>
              <div className="nv-library-control-wrap">
                <Search className="nv-library-search-icon" aria-hidden="true" />
                <input
                  id="novel-search"
                  type="search"
                  autoComplete="off"
                  className={`${UI_INPUT_CLASS} nv-library-control nv-library-search-input`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tên truyện, tên gốc hoặc tác giả…"
                />
                {search && (
                  <button type="button" className="nv-library-clear-search" aria-label="Xóa từ khóa tìm kiếm" onClick={() => setSearch('')}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div className="nv-library-field">
              <label htmlFor="novel-status-filter">Trạng thái</label>
              <div className="nv-library-control-wrap">
                <select id="novel-status-filter" className={`${UI_INPUT_CLASS} nv-library-control nv-library-select`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(NOVEL_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDown className="nv-library-select-icon" aria-hidden="true" />
              </div>
            </div>
            <div className="nv-library-field">
              <label htmlFor="novel-genre-filter">Thể loại</label>
              <div className="nv-library-control-wrap">
                <select id="novel-genre-filter" className={`${UI_INPUT_CLASS} nv-library-control nv-library-select`} value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
                  <option value="">Tất cả thể loại</option>
                  {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
                </select>
                <ChevronDown className="nv-library-select-icon" aria-hidden="true" />
              </div>
            </div>
          </div>
          <div className="nv-library-filter-summary">
            <p role="status" aria-live="polite" aria-atomic="true">
              {loading ? 'Đang tải thư viện…' : <><strong>{filteredNovels.length}</strong> / {novels.length} tiểu thuyết</>}
            </p>
            {(search || statusFilter || genreFilter) && (
              <button type="button" className="nv-library-reset" onClick={() => { setSearch(''); setStatusFilter(''); setGenreFilter(''); }}>
                <X className="h-3.5 w-3.5" aria-hidden="true" /> Xóa bộ lọc
              </button>
            )}
          </div>
        </section>

        {loading ? (
          <div className="py-24 flex justify-center"><LoaderCircle className="w-7 h-7 animate-spin text-[#9fc7b8]" /></div>
        ) : filteredNovels.length === 0 ? (
          <div className="nv-library-glass py-20 text-center">
            <Library className="w-11 h-11 text-[#aeb9b3]/50 mx-auto" />
            <h2 className="text-lg font-medium text-[#e3e2da] mt-4">Chưa có tiểu thuyết phù hợp</h2>
            <p className="text-sm text-[#aeb9b3] mt-1">Tạo một bản thảo mới hoặc thử từ khóa khác.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredNovels.map((novel) => (
              <NovelCard
                key={novel.id}
                novel={novel}
                onOpen={loadChapters}
                onEdit={openNovelForm}
                onDelete={removeNovel}
              />
            ))}
          </div>
        )}

        {novelForm && (
          <NovelFormModal
            novelForm={novelForm}
            genres={genres}
            saving={saving}
            onChange={setNovelForm}
            onSubmit={saveNovel}
            onClose={() => setNovelForm(null)}
          />
        )}
      </div>
    </main>
  );
}

