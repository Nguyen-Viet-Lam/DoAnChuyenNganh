import React from 'react';
import { TRANSLATION_PHASE_META } from '../config/constants';

const TONE_CLASS = {
  live: 'border-[#9fc7b8]/45 bg-[#9fc7b8]/15 text-[#cfe8dd]',
  info: 'border-sky-400/30 bg-sky-500/10 text-sky-200',
  warn: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  ok: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  muted: 'border-[#3a4943] bg-[#18201d] text-[#aeb9b3]',
};

/**
 * Hiển thị rõ dự án đang ở giai đoạn nào và hoàn thành tới đâu.
 * Dữ liệu lấy từ backend (summarizeNovelProgress): progressPercent tính theo chương,
 * translationPhase mô tả giai đoạn hiện tại.
 */
export default function TranslationProgress({ item, showBar = true, className = '' }) {
  const phase = item.translationPhase || 'NOT_STARTED';
  const meta = TRANSLATION_PHASE_META[phase] || TRANSLATION_PHASE_META.NOT_STARTED;
  const percent = Math.min(100, Math.max(0, Number(item.progressPercent) || 0));
  const totalChapters = item.totalChapters ?? 0;
  const translated = item.translatedChapters ?? 0;
  const translating = item.translatingChapters ?? 0;
  const live = phase === 'TRANSLATING';

  const parts = [`${translated}/${totalChapters} chương đã dịch`];
  if (translating > 0) parts.push(`${translating} đang dịch`);
  if ((item.reviewedChapters ?? 0) > 0) parts.push(`${item.reviewedChapters} đã duyệt`);
  if ((item.publishedChapters ?? 0) > 0) parts.push(`${item.publishedChapters} đã xuất bản`);
  if ((item.failedChapters ?? 0) > 0) parts.push(`${item.failedChapters} lỗi`);

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium ${TONE_CLASS[meta.tone]}`}>
          {live && <span className="nv-live-dot" aria-hidden="true" />}
          {meta.label}
        </span>
        <span className="text-xs font-semibold tabular-nums text-[#9fc7b8]">{percent}%</span>
      </div>
      {showBar && (
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#34423d]"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ dịch"
        >
          <div
            className={`h-full rounded-full bg-[#9fc7b8] transition-[width] duration-500 ${live ? 'nv-bar-live' : ''}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
      <p className="mt-1.5 text-[11px] leading-relaxed text-[#aeb9b3]">{parts.join(' · ')}</p>
    </div>
  );
}

