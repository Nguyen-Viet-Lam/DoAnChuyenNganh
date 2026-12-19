import React from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, BookUp2, ChevronRight, FilePlus2, LoaderCircle, Pencil, Trash2,
} from 'lucide-react';
import { CHAPTER_STATUS_LABELS } from '../../config/constants';
import TranslationProgress from '../../components/TranslationProgress';

const DONE = ['TRANSLATED', 'REVIEWED', 'PUBLISHED'];

// Tính lại từ danh sách chương hiện có để thanh tiến độ luôn khớp với bảng bên dưới.
function summarizeFromChapters(chapters, fallback) {
  if (!chapters.length) return fallback;
  const count = (...statuses) => chapters.filter((chapter) => statuses.includes(chapter.status)).length;
  const sum = chapters.reduce((total, chapter) => {
    if (['REVIEWED', 'PUBLISHED'].includes(chapter.status)) return total + 100;
    if (chapter.totalSegments > 0) return total + (chapter.progressPercent || 0);
    return total + (DONE.includes(chapter.status) ? 100 : 0);
  }, 0);
  const translating = count('TRANSLATING');
  const failed = count('FAILED');
  const translated = count(...DONE);
  const reviewed = count('REVIEWED', 'PUBLISHED');
  const published = count('PUBLISHED');
  let translationPhase = 'IN_PROGRESS';
  if (translating > 0) translationPhase = 'TRANSLATING';
  else if (failed > 0) translationPhase = 'NEEDS_ATTENTION';
  else if (published === chapters.length) translationPhase = 'PUBLISHED';
  else if (reviewed === chapters.length) translationPhase = 'READY_TO_PUBLISH';
  else if (translated === chapters.length) translationPhase = 'REVIEWING';
  else if (count('DRAFT') === chapters.length) translationPhase = 'NOT_STARTED';
  return {
    ...fallback,
    totalChapters: chapters.length,
    progressPercent: Math.round(sum / chapters.length),
    translationPhase,
    translatingChapters: translating,
    translatedChapters: translated,
    reviewedChapters: reviewed,
    publishedChapters: published,
    failedChapters: failed,
  };
}

export default function ChapterListView({
  selectedNovel,
  chapters,
  chapterLoading,
  movingChapterId,
  publishingChapterId,
  onBack,
  onCreateChapter,
  onOpenEditor,
  onMoveChapter,
  onSetPublication,
  onEditChapter,
  onRemoveChapter,
}) {
  const canManageContent = ['OWNER', 'EDITOR'].includes(selectedNovel.accessRole);
  const canOpenEditor = ['OWNER', 'EDITOR', 'REVIEWER', 'VIEWER'].includes(selectedNovel.accessRole);

  return (
    <main className="wrap py-8">
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-10 px-3 rounded-lg border border-[#3a4943] bg-[#212b27] inline-flex items-center gap-2 text-xs font-medium text-[#e3e2da] hover:border-[#9fc7b8]/40"
        >
          <ArrowLeft className="w-4 h-4 text-[#9fc7b8]" /> Trở lại thư viện
        </button>

        <section className="nv-glass-panel rounded-3xl p-6 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9fc7b8]/30 bg-[#18201d] px-3 py-1 text-xs font-medium text-[#9fc7b8]">
              Quản lý chương · {selectedNovel.sourceLanguage?.toUpperCase()} → {selectedNovel.targetLanguage?.toUpperCase()}
            </span>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#e3e2da] mt-3">{selectedNovel.title}</h1>
            <p className="text-sm text-[#aeb9b3] mt-1.5">
              {selectedNovel.author || 'Chưa cập nhật tác giả'} · {chapters.length} chương
            </p>
            <TranslationProgress item={summarizeFromChapters(chapters, selectedNovel)} className="mt-4 max-w-md" />
          </div>
          {canManageContent && (
            <button
              type="button"
              onClick={onCreateChapter}
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] px-5 text-sm font-semibold text-[#18201d] hover:bg-[#b8dacd] active:translate-y-px"
            >
              <FilePlus2 className="w-4 h-4" /> Tạo chương mới
            </button>
          )}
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
                className="nv-glass-card group rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-4"
              >
                <button
                  type="button"
                  disabled={!canOpenEditor}
                  onClick={() => canOpenEditor && onOpenEditor(chapter.id)}
                  className="flex-1 text-left min-w-0 disabled:cursor-default"
                >
                  <div className="flex items-center gap-4">
                    <span className="w-11 h-11 shrink-0 rounded-xl border border-[#3a4943] bg-[#18201d] text-[#9fc7b8] flex items-center justify-center text-sm font-mono font-medium">
                      #{chapter.chapterNumber}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-medium text-[#e3e2da] truncate group-hover:text-[#9fc7b8] transition-colors">{chapter.title}</h2>
                      <p className="text-xs text-[#aeb9b3] mt-1">
                        <span className="text-[#9fc7b8]">{CHAPTER_STATUS_LABELS[chapter.status] || chapter.status}</span> · {chapter.wordCount} từ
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
                {canManageContent && (
                  <div className="flex items-center gap-2 ml-14 md:ml-0">
                    <div className="flex rounded-xl border border-[#3a4943] bg-[#18201d] p-1">
                      <button
                        type="button"
                        disabled={index === 0 || movingChapterId === chapter.id}
                        onClick={() => onMoveChapter(chapter, 'up')}
                        aria-label={`Đưa chương ${chapter.chapterNumber} lên trên`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#aeb9b3] hover:bg-[#26312d] hover:text-[#e3e2da] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === chapters.length - 1 || movingChapterId === chapter.id}
                        onClick={() => onMoveChapter(chapter, 'down')}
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
                    {['REVIEWED', 'PUBLISHED'].includes(chapter.status) && (
                      <button
                        type="button"
                        disabled={publishingChapterId === chapter.id}
                        onClick={() => onSetPublication(chapter)}
                        className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#9fc7b8] bg-[#18201d] hover:border-[#9fc7b8]/50 border border-[#3a4943] rounded-xl disabled:opacity-50"
                      >
                        <BookUp2 className="h-3.5 w-3.5" /> {chapter.status === 'PUBLISHED' ? 'Gỡ xuất bản' : 'Xuất bản'}
                      </button>
                    )}
                    {chapter.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => onEditChapter(chapter)}
                        className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#e3e2da] bg-[#18201d] hover:border-[#4c5d56] border border-[#3a4943] rounded-xl"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Sửa
                      </button>
                    )}
                    {chapter.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => onRemoveChapter(chapter)}
                        className="min-h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-rose-300 bg-[#3a2226] hover:bg-rose-500/20 border border-rose-500/25 rounded-xl"
                      >
                        <Trash2 className="w-3.5 w-3.5" /> Xóa
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

