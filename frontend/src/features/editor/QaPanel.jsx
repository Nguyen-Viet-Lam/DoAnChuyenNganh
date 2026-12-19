import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, EyeOff, RotateCcw, ScanSearch, X } from 'lucide-react';

const TYPE_LABELS = {
  EMPTY_TRANSLATION: 'Bản dịch rỗng',
  TOO_SHORT: 'Bản dịch quá ngắn',
  GLOSSARY_MISMATCH: 'Sai thuật ngữ',
  UNTRANSLATED_SOURCE: 'Còn sót chữ gốc',
  NUMBER_MISMATCH: 'Thiếu/lệch số liệu',
};

export default function QaPanel({ qa, running, onRun, onJump, onIgnore, onRestore, onClose }) {
  const [filter, setFilter] = useState('ACTIVE');
  const issues = useMemo(() => qa?.issues || [], [qa?.issues]);
  const summary = qa?.summary || { total: 0, errors: 0, warnings: 0, ignored: 0 };
  const visibleIssues = useMemo(
    () => issues.filter((issue) => (filter === 'IGNORED' ? issue.ignored : !issue.ignored)),
    [filter, issues]
  );

  return (
    <aside className="editor-context-panel editor-qa-panel z-20 flex w-full flex-col xl:w-[340px]">
      <div className="p-4 border-b border-[#3a4943] flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-[#e3e2da]">Kiểm tra chất lượng (QA)</h2>
          <p className="text-xs text-[#aeb9b3] mt-1">Sửa lỗi mức bắt buộc trước khi duyệt chương.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng bảng QA" className="min-h-10 min-w-10 rounded-lg border border-[#3a4943] bg-[#18201d] p-2 text-[#aeb9b3] hover:text-[#e3e2da]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-[#3a4943] space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[#3a2226] border border-rose-500/30 p-2.5">
            <strong className="block text-lg font-mono text-rose-200">{summary.errors}</strong>
            <span className="text-[11px] text-rose-300">Lỗi bắt buộc</span>
          </div>
          <div className="rounded-xl bg-[#3a3020] border border-amber-500/30 p-2.5">
            <strong className="block text-lg font-mono text-amber-200">{summary.warnings}</strong>
            <span className="text-[11px] text-amber-300">Cảnh báo</span>
          </div>
          <div className="rounded-xl bg-[#18201d] border border-[#3a4943] p-2.5">
            <strong className="block text-lg font-mono text-[#e3e2da]">{summary.ignored}</strong>
            <span className="text-[11px] text-[#aeb9b3]">Đã bỏ qua</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRun}
          disabled={running}
          className="w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-60"
        >
          <ScanSearch className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Đang kiểm tra...' : 'Kiểm tra lại chương'}
        </button>

        <div className="grid grid-cols-2 rounded-xl border border-[#3a4943] bg-[#18201d] p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setFilter('ACTIVE')}
            className={`min-h-9 rounded-lg transition-colors ${filter === 'ACTIVE' ? 'bg-[#212b27] text-[#e3e2da]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
          >
            Đang xử lý
          </button>
          <button
            type="button"
            onClick={() => setFilter('IGNORED')}
            className={`min-h-9 rounded-lg transition-colors ${filter === 'IGNORED' ? 'bg-[#212b27] text-[#e3e2da]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
          >
            Đã bỏ qua
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {visibleIssues.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#9fc7b8] mx-auto" />
            <p className="text-sm font-medium text-[#e3e2da] mt-3">
              {filter === 'ACTIVE' ? 'Không còn cảnh báo đang xử lý' : 'Chưa có cảnh báo bị bỏ qua'}
            </p>
          </div>
        ) : visibleIssues.map((issue) => {
          const isError = issue.severity === 'ERROR';
          const Icon = isError ? AlertCircle : AlertTriangle;
          return (
            <article
              key={issue.id}
              className={`rounded-xl border p-3.5 transition-colors ${isError ? 'border-rose-500/35 bg-[#3a2226]' : 'border-amber-500/35 bg-[#3a3020]'}`}
            >
              <button type="button" onClick={() => onJump(issue)} className="w-full text-left group">
                <div className="flex items-start gap-2.5">
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isError ? 'text-rose-300' : 'text-amber-300'}`} />
                  <div>
                    <div className="text-xs font-semibold text-[#e3e2da]">
                      Đoạn #{(issue.segment?.orderIndex ?? 0) + 1} · {TYPE_LABELS[issue.type] || issue.type}
                    </div>
                    <p className="text-xs leading-5 text-[#aeb9b3] mt-1 group-hover:text-[#9fc7b8] transition-colors">{issue.message}</p>
                  </div>
                </div>
              </button>
              {!isError && (
                <button
                  type="button"
                  onClick={() => issue.ignored ? onRestore(issue.id) : onIgnore(issue.id)}
                  className="mt-3 min-h-8 inline-flex items-center gap-1.5 text-xs font-medium text-[#9fc7b8] hover:underline"
                >
                  {issue.ignored ? <RotateCcw className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {issue.ignored ? 'Khôi phục cảnh báo' : 'Bỏ qua cảnh báo'}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </aside>
  );
}
