import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Flag, Gauge, Sparkles } from 'lucide-react';

const DECISION_LABELS = {
  LOCAL_ACCEPTED: 'Dùng Local (đạt ngưỡng)',
  GEMINI_ESCALATED: 'Chuyển Gemini',
  GEMINI_SELECTED: 'Chọn Gemini',
  LOCAL_RETAINED: 'Giữ Local (cần xem lại)',
  HUMAN_REVIEW_REQUIRED: 'Cần kiểm tra thủ công',
  USER_EDITED: 'Đã biên tập thủ công',
};

const SOURCE_LABELS = {
  GEMINI: 'Gemini',
  LOCAL: 'Local AI',
  LOCAL_CANDIDATE: 'Ứng viên Local',
  USER: 'Biên tập viên',
};

const REASON_LABELS = {
  EMPTY_TRANSLATION: 'Bản dịch đang bị rỗng (chặn cứng 0 điểm).',
  MOJIBAKE: 'Phát hiện ký tự lỗi font / mã hóa (trần tối đa 50 điểm).',
  CJK_LEAK: 'Còn sót nhiều chữ Hán (≥ 25%) trong bản dịch tiếng Việt (trần tối đa 55 điểm).',
  COVERAGE_OUT_OF_RANGE: 'Độ dài bản dịch lệch mạnh so với bản gốc (trần tối đa 60 điểm).',
  ALL_GLOSSARY_MISSED: 'Bỏ sót toàn bộ thuật ngữ Glossary có trong đoạn (trần tối đa 60 điểm).',
  NUMBER_MISMATCH: 'Thiếu hoặc lệch con số so với bản gốc.',
};

function buildQualityNotes(qualityDetails) {
  if (!qualityDetails) return [];
  const notes = [];
  const metrics = qualityDetails.metrics || {};

  for (const code of qualityDetails.reasons || []) {
    if (code === 'NUMBER_MISMATCH' && metrics.entities?.missingNumbers?.length) {
      notes.push(`Thiếu số liệu gốc trong bản dịch: ${metrics.entities.missingNumbers.slice(0, 4).join(', ')}.`);
    } else if (REASON_LABELS[code]) {
      notes.push(REASON_LABELS[code]);
    }
  }

  if (metrics.terminology?.total > 0 && metrics.terminology.matched < metrics.terminology.total) {
    const missingList = (metrics.terminology.missingTerms || [])
      .slice(0, 3)
      .map((item) => `“${item.originalTerm}” → “${item.vietnameseTerm}”`)
      .join(', ');
    notes.push(
      missingList
        ? `Thuật ngữ Glossary khớp ${metrics.terminology.matched}/${metrics.terminology.total} (thiếu: ${missingList}).`
        : `Thuật ngữ Glossary khớp ${metrics.terminology.matched}/${metrics.terminology.total} từ xuất hiện trong đoạn gốc.`
    );
  }
  if (metrics.entities?.total > 0 && metrics.entities.matched < metrics.entities.total) {
    notes.push(`Thực thể / tên riêng khớp ${metrics.entities.matched}/${metrics.entities.total} (một số từ viết hoa hoặc số đã bị dịch/biến đổi).`);
  }
  if ((metrics.coverage?.score ?? 100) < 80 && metrics.coverage?.ratio !== undefined) {
    notes.push(`Tỷ lệ độ dài dịch/gốc là ${metrics.coverage.ratio}x, lệch khỏi vùng lý tưởng.`);
  }
  if ((metrics.fluency?.score ?? 100) < 80) {
    notes.push('Độ tự nhiên bị trừ điểm do sót chữ gốc hoặc lặp từ/dấu câu.');
  }
  if ((metrics.structure?.score ?? 100) < 80) {
    notes.push(`Lệch cấu trúc ${metrics.structure.paragraphDelta || 0} đoạn văn, ${metrics.structure.quoteDelta || 0} dấu ngoặc kép.`);
  }

  return notes;
}

export default function SegmentRow({
  segment,
  sourceLang = 'zh',
  targetLang = 'vi',
  onTextChange,
  onToggleReview,
  onRetranslate,
  isRetranslating,
  issues = [],
  highlighted = false,
  readOnly = false,
}) {
  const [text, setText] = useState(segment.translatedText || '');
  const debounceTimer = useRef(null);

  useEffect(() => {
    // Prop changes here come from AI retranslation or a server refresh.
    // oxlint-disable-next-line react/set-state-in-effect
    setText(segment.translatedText || '');
  }, [segment.translatedText, segment.updatedAt]);

  useEffect(() => () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
  }, []);

  const saveNow = async () => {
    if (readOnly) return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = null;
    if (text !== (segment.translatedText || '')) {
      await onTextChange(segment.id, text);
    }
  };

  const handleChange = (event) => {
    const value = event.target.value;
    setText(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => onTextChange(segment.id, value), 1200);
  };

  const handleRetranslate = async () => {
    await saveNow();
    await onRetranslate(segment.id);
  };

  const wordCount = (text || '').trim().split(/\s+/).filter(Boolean).length;
  const activeIssues = issues.filter((issue) => !issue.ignored);
  const qualityDetails = segment.qualityDetails || null;
  const qualityScore = Number.isFinite(segment.qualityScore) ? Math.round(segment.qualityScore) : null;
  const scoreTone = qualityScore === null
    ? 'border-[#3a4943] bg-[#18201d] text-[#aeb9b3]'
    : qualityScore >= 85
      ? 'border-emerald-300 bg-[#1f352d] text-emerald-200'
      : qualityScore >= 70
        ? 'border-amber-300 bg-[#3a3020] text-amber-200'
        : 'border-rose-300 bg-[#3a2226] text-rose-200';

  const applyCandidate = async (candidate) => {
    setText(candidate);
    await onTextChange(segment.id, candidate);
  };

  return (
    <div
      id={`segment-${segment.id}`}
      className={`editor-segment-row grid grid-cols-1 gap-5 rounded-2xl border p-5 transition-all md:grid-cols-2 ${
        highlighted
          ? 'border-[#9fc7b8] bg-[#26362d] ring-2 ring-[#9fc7b8]/35'
          : segment.needsReview
            ? 'border-amber-500/45 bg-[#332b1d]'
            : segment.status === 'FAILED'
              ? 'border-rose-500/45 bg-[#3a2226]'
              : 'border-[#3a4943] bg-[#212b27] hover:border-[#4c5d56]'
      }`}
    >
      <div className="flex flex-col justify-between pr-0 md:pr-2">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a4943] bg-[#18201d] px-2.5 py-1 text-xs font-mono font-medium text-[#e3e2da]">
              #{segment.orderIndex + 1}
              <span className="text-[10px] uppercase text-[#aeb9b3]">({sourceLang})</span>
            </span>
            {segment.status === 'PROCESSING' && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#9fc7b8]/30 bg-[#18201d] px-2.5 py-1 text-[11px] text-[#9fc7b8]">
                <Clock className="h-3 w-3 animate-spin" /> Đang dịch...
              </span>
            )}
            {segment.status === 'FAILED' && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-[#3a2226] px-2.5 py-1 text-[11px] text-rose-300">
                <AlertCircle className="h-3 w-3" /> Lỗi dịch
              </span>
            )}
          </div>
          <div className="editor-source-box rounded-xl border p-4">
            <p className="select-text whitespace-pre-wrap font-serif text-sm leading-7 text-[#e3e2da]/95">
              {segment.originalText}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between pt-2 text-[11px] text-[#aeb9b3]">
          <span>{segment.originalText?.length || 0} ký tự gốc</span>
        </div>
      </div>

      <div className="flex flex-col justify-between pl-0 md:border-l md:border-[#3a4943] md:pl-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-[#9fc7b8]">Bản dịch ({targetLang})</span>
              {qualityScore !== null && (
                <span
                  className={`inline-flex min-h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold tabular-nums ${scoreTone}`}
                  title="Điểm kiểm tra tự động dựa trên 5 tiêu chí có trọng số (không phải AI xác nhận đúng)"
                >
                  <Gauge className="h-3.5 w-3.5" /> Điểm kiểm tra tự động: {qualityScore}/100
                  {qualityDetails?.threshold ? ` (ngưỡng ${qualityDetails.threshold})` : ''}
                </span>
              )}
              {qualityDetails && qualityDetails.passed === false && (
                <span className="inline-flex min-h-7 items-center rounded-lg border border-amber-500/40 bg-[#3a3020] px-2 text-[11px] font-medium text-amber-200">
                  Cần kiểm tra thủ công
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onToggleReview(segment.id)}
                title={segment.needsReview ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu cần xem lại'}
                aria-label={segment.needsReview ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu cần xem lại'}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors ${
                  segment.needsReview
                    ? 'border-amber-500/40 bg-[#3a3020] font-medium text-amber-200'
                    : 'border-[#3a4943] bg-[#18201d] text-[#aeb9b3] hover:text-[#e3e2da]'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {segment.needsReview && <span className="text-[11px]">Cần xem lại</span>}
              </button>
              <button
                type="button"
                disabled={isRetranslating || readOnly}
                onClick={handleRetranslate}
                title="Lưu bản nháp rồi dịch lại đoạn này bằng AI"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#9fc7b8]/30 bg-[#18201d] px-3 text-xs font-medium text-[#9fc7b8] transition-colors hover:bg-[#9fc7b8]/15 disabled:opacity-50"
              >
                <Sparkles className={`h-3.5 w-3.5 ${isRetranslating ? 'animate-spin' : ''}`} />
                <span className="text-[11px]">{isRetranslating ? 'Đang dịch...' : 'Dịch lại'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={Math.max(4, Math.ceil((segment.originalText?.length || 50) / 65))}
            value={text}
            onChange={handleChange}
            onBlur={saveNow}
            readOnly={readOnly}
            placeholder="Nhập hoặc chờ AI tạo bản dịch..."
            aria-label={`Bản dịch đoạn ${segment.orderIndex + 1}`}
            className="editor-translation-input w-full resize-y rounded-xl border p-3.5 text-sm leading-7 transition-all focus:outline-none"
          />

          {(segment.localCandidate || segment.geminiCandidate || qualityDetails?.metrics) && (
            <div className="editor-candidate-box mt-3 rounded-xl border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#e3e2da]">
                  Điểm kiểm tra tự động
                  {qualityDetails?.decision ? ` · ${DECISION_LABELS[qualityDetails.decision] || qualityDetails.decision}` : ''}
                </span>
                <span className="text-[11px] text-[#aeb9b3]">
                  Nguồn: {SOURCE_LABELS[segment.translationSource] || segment.translationSource || 'chưa xác định'}
                  {qualityDetails ? ` · ${qualityDetails.passed ? 'Đạt ngưỡng' : 'Chưa đạt ngưỡng'}` : ''}
                </span>
              </div>
              {(segment.localCandidate || segment.geminiCandidate) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {segment.localCandidate && (
                    <button type="button" disabled={readOnly} onClick={() => applyCandidate(segment.localCandidate)} className="min-h-9 rounded-lg border border-[#3a4943] bg-[#18201d] px-3 text-xs font-medium text-[#e3e2da] hover:border-[#9fc7b8]/40 disabled:opacity-50">
                      Dùng bản Local
                    </button>
                  )}
                  {segment.geminiCandidate && (
                    <button type="button" disabled={readOnly} onClick={() => applyCandidate(segment.geminiCandidate)} className="min-h-9 rounded-lg border border-[#9fc7b8]/30 bg-[#26362d] px-3 text-xs font-medium text-[#b8dacd] hover:border-[#9fc7b8]/55 disabled:opacity-50">
                      Dùng bản Gemini
                    </button>
                  )}
                </div>
              )}
              {qualityDetails?.metrics && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-[#aeb9b3] sm:grid-cols-5">
                  {[
                    ['Thuật ngữ', qualityDetails.metrics.terminology?.score, qualityDetails.weights?.terminology ?? 0.3],
                    ['Bao phủ', qualityDetails.metrics.coverage?.score, qualityDetails.weights?.coverage ?? 0.25],
                    ['Thực thể', qualityDetails.metrics.entities?.score, qualityDetails.weights?.entities ?? 0.2],
                    ['Tự nhiên', qualityDetails.metrics.fluency?.score, qualityDetails.weights?.fluency ?? 0.15],
                    ['Cấu trúc', qualityDetails.metrics.structure?.score, qualityDetails.weights?.structure ?? 0.1],
                  ].map(([label, value, weight]) => (
                    <span
                      key={label}
                      className={`rounded-lg border px-2 py-1.5 text-center ${
                        (value ?? 100) < 60
                          ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                          : (value ?? 100) < 80
                            ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                            : 'border-transparent bg-[#18201d] text-[#aeb9b3]'
                      }`}
                    >
                      {label} ({Math.round(Number(weight) * 100)}%) <strong className="block text-[#e3e2da]">{Math.round(value ?? 0)}</strong>
                    </span>
                  ))}
                </div>
              )}
              {(() => {
                const notes = buildQualityNotes(qualityDetails);
                if (!notes.length && qualityDetails?.passed !== false) return null;
                return (
                  <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-100">
                    <div className="font-semibold text-amber-200">Lý do cần xem lại:</div>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-amber-100/90">
                      {notes.length > 0 ? notes.map((note) => <li key={note}>{note}</li>) : (
                        <li>Tổng điểm {Math.round(qualityScore ?? 0)}/100 thấp hơn ngưỡng {qualityDetails?.threshold ?? 80} của cấu hình hiện tại.</li>
                      )}
                    </ul>
                  </div>
                );
              })()}
            </div>
          )}

          {activeIssues.map((issue) => (
            <div
              key={issue.id}
              className={`mt-2.5 flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                issue.severity === 'ERROR'
                  ? 'border-rose-500/35 bg-[#3a2226] text-rose-200'
                  : 'border-amber-500/35 bg-[#3a3020] text-amber-200'
              }`}
            >
              {issue.severity === 'ERROR'
                ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />}
              <span>{issue.message}</span>
            </div>
          ))}

          {segment.errorMessage && (
            <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-[#3a2226] p-2.5 text-xs text-rose-200">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
              <span>{segment.errorMessage}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between pt-2 text-[11px] text-[#aeb9b3]">
          <span>{wordCount} từ tiếng Việt</span>
          {segment.status === 'COMPLETED' && (
            <span className="flex items-center gap-1 font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Đã hoàn thành
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
