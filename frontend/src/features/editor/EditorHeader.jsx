import React from 'react';
import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  Cloud,
  ScanSearch,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  TRANSLATING: 'Đang dịch',
  PARTIAL: 'Dịch một phần',
  TRANSLATED: 'Đã dịch xong',
  REVIEWED: 'Đã duyệt',
  FAILED: 'Lỗi dịch',
  PUBLISHED: 'Đã xuất bản',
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
  estimatedCalls = 0,
  readOnly = false,
  onBack,
}) {
  const statusLabel = STATUS_LABELS[chapter?.status] || STATUS_LABELS.DRAFT;
  const issueCount = (qaSummary?.errors || 0) + (qaSummary?.warnings || 0);
  const savedLabel = saveStatus === 'saving'
    ? 'Đang lưu'
    : saveStatus === 'error' ? 'Lỗi lưu' : 'Đã đồng bộ';

  return (
    <header className="editor-header">
      <div className="editor-header-main">
        <div className="editor-brand-block">
          <button type="button" onClick={onBack} aria-label="Trở lại thư viện" className="editor-icon-button">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="editor-brand-mark" aria-hidden="true">N</span>
          <div className="min-w-0">
            <strong className="editor-brand-name">NovelVerse AI</strong>
            <span className="editor-brand-subtitle">Xưởng dịch và biên tập tiểu thuyết</span>
          </div>
        </div>

        <div className="editor-chapter-heading">
          <span className="editor-chapter-book">{novel?.title || 'Tiểu thuyết'}</span>
          <h1>Chương {chapter?.chapterNumber || 1}: {chapter?.title || 'Chưa đặt tên'}</h1>
          <span className={`editor-status editor-status--${String(chapter?.status || 'DRAFT').toLowerCase()}`}>{statusLabel}</span>
        </div>

        <div className="editor-header-actions">
          <span className={`editor-save-state editor-save-state--${saveStatus}`}>
            <Cloud className="h-3.5 w-3.5" /> {savedLabel}
          </span>
          {usage && <span className="editor-ai-usage" title={`${usage.used}/${usage.limit} lượt đã dùng hôm nay`}>
            AI {usage.remaining}/{usage.limit}
          </span>}
          {!readOnly && estimatedCalls > 0 && (
            <span
              className={`editor-ai-usage ${usage && estimatedCalls > usage.remaining ? 'text-amber-600' : ''}`}
              title={`Ước tính cần ~${estimatedCalls} lượt gọi AI cho phần chưa dịch (mỗi batch tối đa ${capabilities?.batchMaxChars || 8000} ký tự)`}
            >
              ~{estimatedCalls} lượt
            </span>
          )}
          <button type="button" disabled={isTranslating || readOnly} onClick={onTranslateChapter} title={readOnly ? 'Gỡ xuất bản trước khi dịch lại' : undefined} className="editor-action editor-action--translate">
            <Sparkles className={`h-4 w-4 ${isTranslating ? 'animate-spin' : ''}`} />
            {isTranslating ? 'Đang dịch' : 'Dịch tiếp'}
          </button>
          <button type="button" disabled={isCompleting || chapter?.status === 'REVIEWED' || readOnly} onClick={onCompleteReview} className="editor-action editor-action--primary">
            <CheckCircle2 className="h-4 w-4" />
            {readOnly ? 'Đã xuất bản' : chapter?.status === 'REVIEWED' ? 'Đã duyệt' : 'Duyệt chương'}
          </button>
        </div>
      </div>

      <div className="editor-header-tools">
        <div className="editor-progress-block">
          <span>{summary?.completed || 0}/{summary?.total || 0} đoạn</span>
          <span className="editor-progress-track" aria-label={`Tiến độ ${summary?.percent || 0}%`}>
            <span style={{ width: `${summary?.percent || 0}%` }} />
          </span>
          <strong>{summary?.percent || 0}%</strong>
        </div>

        <div className="editor-settings">
          <label>
            <span className="sr-only">Chế độ dịch</span>
            <select value={translationMode} onChange={(event) => onTranslationModeChange?.(event.target.value)} disabled={isTranslating || readOnly}>
              {(capabilities?.modes || ['gemini', 'hybrid', 'local']).map((mode) => <option key={mode} value={mode}>{MODE_LABELS[mode] || mode}</option>)}
            </select>
            <ChevronDown className="h-3.5 w-3.5" />
          </label>
          <label>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="sr-only">Ngưỡng chất lượng</span>
            <select value={qualityProfile} onChange={(event) => onQualityProfileChange?.(event.target.value)} disabled={isTranslating || readOnly}>
              {Object.entries(QUALITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <ChevronDown className="h-3.5 w-3.5" />
          </label>
          <label>
            <span className="sr-only">Phong cách dịch</span>
            <select value={translationStyle} onChange={(event) => onTranslationStyleChange(event.target.value)} disabled={isTranslating || readOnly}>
              {styles.map((style) => <option key={style} value={style}>{STYLE_LABELS[style] || style}</option>)}
            </select>
            <ChevronDown className="h-3.5 w-3.5" />
          </label>
        </div>

        <div className="editor-context-tabs" role="tablist" aria-label="Bảng công cụ">
          <button type="button" role="tab" aria-selected={showQa} onClick={() => { setShowQa(true); setShowGlossary(false); }} className={showQa ? 'is-active' : ''}>
            <ScanSearch className="h-3.5 w-3.5" /> QA
            {issueCount > 0 && <span>{issueCount}</span>}
          </button>
          <button type="button" role="tab" aria-selected={showGlossary} onClick={() => { setShowGlossary(true); setShowQa(false); }} className={showGlossary ? 'is-active' : ''}>
            <BookMarked className="h-3.5 w-3.5" /> Thuật ngữ
          </button>
        </div>
      </div>
    </header>
  );
}
