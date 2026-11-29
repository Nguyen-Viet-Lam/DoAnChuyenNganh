import React from 'react';
import { ArrowLeft, CheckCircle2, BookOpen, BookMarked, Save, ScanSearch, SlidersHorizontal, Sparkles } from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: { text: 'Bản nháp', style: 'bg-[#18201d] text-[#aeb9b3] border-[#3a4943]' },
  TRANSLATING: { text: 'Đang dịch...', style: 'bg-[#18201d] text-[#9fc7b8] border-[#9fc7b8]/30' },
  PARTIAL: { text: 'Dịch một phần', style: 'bg-[#3a3020] text-amber-200 border-amber-500/30' },
  TRANSLATED: { text: 'Đã dịch xong', style: 'bg-[#18201d] text-[#9fc7b8] border-[#9fc7b8]/40' },
  REVIEWED: { text: 'Đã duyệt', style: 'bg-[#1f352d] text-emerald-200 border-emerald-500/40' },
  FAILED: { text: 'Lỗi dịch', style: 'bg-[#3a2226] text-rose-200 border-rose-500/35' },
  PUBLISHED: { text: 'Đã xuất bản', style: 'bg-[#9fc7b8]/15 text-[#9fc7b8] border-[#9fc7b8]/40' },
};

const STYLE_LABELS = {
  modern: 'Hiện đại',
  natural: 'Tự nhiên',
  ancient: 'Cổ trang',
  wuxia: 'Kiếm hiệp',
  xianxia: 'Tiên hiệp',
};

const MODE_LABELS = {
  gemini: 'Gemini Batch',
  hybrid: 'Hybrid tiết kiệm',
  local: 'Local AI',
};

const QUALITY_LABELS = {
  economy: 'Tiết kiệm · 65',
  balanced: 'Cân bằng · 80',
  quality: 'Chất lượng · 90',
};

export default function EditorHeader({
  chapter,
  novel,
  summary,
  qaSummary,
  saveStatus,
  showGlossary,
  setShowGlossary,
  showQa,
  setShowQa,
  onCompleteReview,
  isCompleting,
  onTranslateChapter,
  isTranslating,
  styles,
  translationStyle,
  onTranslationStyleChange,
  translationMode = 'gemini',
  onTranslationModeChange,
  qualityProfile = 'balanced',
  onQualityProfileChange,
  capabilities,
  usage,
  onBack,
}) {
  const statusInfo = STATUS_LABELS[chapter?.status] || STATUS_LABELS.DRAFT;

  return (
    <header className="sticky top-[72px] z-30 border-b border-[#3a4943] bg-[#212b27]/95 backdrop-blur-md px-4 md:px-6 py-3.5">
      <div className="max-w-[1680px] mx-auto flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Trở lại danh sách chương"
            className="w-11 h-11 shrink-0 rounded-xl border border-[#3a4943] bg-[#18201d] text-[#e3e2da] hover:border-[#9fc7b8]/40 flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="p-2.5 rounded-xl border border-[#9fc7b8]/25 bg-[#18201d] text-[#9fc7b8] hidden sm:block">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full border border-[#3a4943] text-[#aeb9b3] bg-[#18201d]">
                {novel?.title || 'Tiểu thuyết'}
              </span>
              <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${statusInfo.style}`}>
                {statusInfo.text}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-medium text-[#e3e2da] mt-1 truncate">
              Chương {chapter?.chapterNumber || 1}: {chapter?.title || 'Chưa đặt tên'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-[#aeb9b3] mr-1">
            <Save className={`w-3.5 h-3.5 ${saveStatus === 'saving' ? 'animate-spin text-amber-300' : saveStatus === 'error' ? 'text-rose-600' : 'text-[#9fc7b8]'}`} />
            <span>
              {saveStatus === 'saving' && 'Đang lưu nháp...'}
              {saveStatus === 'saved' && 'Đã lưu đồng bộ'}
              {saveStatus === 'idle' && 'Đã đồng bộ'}
              {saveStatus === 'error' && 'Lỗi lưu dữ liệu'}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-[#18201d] border border-[#3a4943] px-3 py-2 rounded-xl text-xs">
            <span className="text-[#aeb9b3]">Tiến độ:</span>
            <div className="w-20 bg-[#34423d] rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#9fc7b8] h-2 rounded-full transition-all duration-300"
                style={{ width: `${summary?.percent || 0}%` }}
              />
            </div>
            <span className="font-mono font-medium text-[#e3e2da]">{summary?.percent || 0}%</span>
            <span className="text-[#aeb9b3]">({summary?.completed || 0}/{summary?.total || 0})</span>
          </div>

          <button
            type="button"
            onClick={() => setShowGlossary(!showGlossary)}
            className={`min-h-10 flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium border transition-colors ${
              showGlossary
                ? 'bg-[#9fc7b8]/15 border-[#9fc7b8]/50 text-[#9fc7b8]'
                : 'bg-[#18201d] border-[#3a4943] text-[#e3e2da] hover:border-[#4c5d56]'
            }`}
          >
            <BookMarked className="w-4 h-4 text-[#9fc7b8]" />
            <span>Thuật ngữ</span>
          </button>

          <label className="sr-only" htmlFor="translation-mode">Chế độ dịch</label>
          <select
            id="translation-mode"
            value={translationMode}
            onChange={(event) => onTranslationModeChange?.(event.target.value)}
            disabled={isTranslating}
            title={
              capabilities?.localAi?.ready
                ? `Local AI sẵn sàng (${capabilities.localAi.model})`
                : `${capabilities?.localAi?.reason || 'Local AI chưa bật'} — Hybrid sẽ tự chuyển sang Gemini Batch`
            }
            className="min-h-10 rounded-xl border border-[#3a4943] bg-[#18201d] px-3 text-xs font-medium text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none disabled:opacity-60"
          >
            {(capabilities?.modes || ['gemini', 'hybrid', 'local']).map((mode) => (
              <option key={mode} value={mode}>{MODE_LABELS[mode] || mode}</option>
            ))}
          </select>

          {translationMode === 'hybrid' && (
            <div className="flex min-h-10 items-center gap-2 rounded-xl border border-[#3a4943] bg-[#18201d] px-2.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#9fc7b8]" />
              <label className="sr-only" htmlFor="quality-profile">Ngưỡng Quality Gate</label>
              <select
                id="quality-profile"
                value={qualityProfile}
                onChange={(event) => onQualityProfileChange?.(event.target.value)}
                disabled={isTranslating}
                className="min-h-9 border-0 bg-transparent text-xs font-medium text-[#e3e2da] outline-none disabled:opacity-60"
                title="Điểm thấp hơn ngưỡng sẽ được chuyển sang Gemini"
              >
                {Object.entries(QUALITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          )}

          <label className="sr-only" htmlFor="translation-style">Phong cách dịch</label>
          <select
            id="translation-style"
            value={translationStyle}
            onChange={(event) => onTranslationStyleChange(event.target.value)}
            disabled={isTranslating}
            className="min-h-10 rounded-xl border border-[#3a4943] bg-[#18201d] px-3 text-xs font-medium text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none disabled:opacity-60"
          >
            {styles.map((style) => <option key={style} value={style}>{STYLE_LABELS[style] || style}</option>)}
          </select>

          <button
            type="button"
            onClick={() => setShowQa(!showQa)}
            className={`min-h-10 flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium border transition-colors ${
              showQa
                ? 'bg-[#9fc7b8]/15 border-[#9fc7b8]/50 text-[#9fc7b8]'
                : 'bg-[#18201d] border-[#3a4943] text-[#e3e2da] hover:border-[#4c5d56]'
            }`}
          >
            <ScanSearch className="w-4 h-4 text-[#9fc7b8]" />
            <span>QA</span>
            {(qaSummary?.errors || qaSummary?.warnings) > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full border border-rose-400/35 bg-[#3a2226] text-rose-100 text-[10px] font-semibold flex items-center justify-center">
                {(qaSummary?.errors || 0) + (qaSummary?.warnings || 0)}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={isTranslating}
            onClick={onTranslateChapter}
            className="flex min-h-10 items-center gap-1.5 rounded-xl border border-[#9fc7b8]/35 bg-[#18201d] px-3.5 text-xs font-medium text-[#9fc7b8] hover:bg-[#9fc7b8]/10 disabled:opacity-60"
          >
            <Sparkles className={`h-4 w-4 ${isTranslating ? 'animate-spin' : ''}`} />
            <span>{isTranslating ? 'Đang dịch' : 'Dịch tiếp'}</span>
          </button>

          {usage && (
            <span className="rounded-lg border border-[#3a4943] bg-[#18201d] px-2.5 py-2 text-[11px] tabular-nums text-[#aeb9b3]" title={`${usage.used}/${usage.limit} lượt đã dùng hôm nay`}>
              AI còn {usage.remaining}/{usage.limit}
            </span>
          )}

          <button
            type="button"
            disabled={isCompleting || chapter?.status === 'REVIEWED'}
            onClick={onCompleteReview}
            className={`min-h-10 flex items-center gap-1.5 px-4 rounded-xl text-xs font-semibold transition-all ${
              chapter?.status === 'REVIEWED'
                ? 'bg-[#1f352d] border border-emerald-500/40 text-emerald-200 cursor-default'
                : 'bg-[#9fc7b8] text-[#18201d] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-50'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{chapter?.status === 'REVIEWED' ? 'Đã duyệt chương' : 'Xác nhận hoàn tất'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
