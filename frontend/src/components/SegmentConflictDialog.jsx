import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function SegmentConflictDialog({
  conflict,
  resolving,
  onUseServer,
  onKeepMine,
  onClose,
}) {
  if (!conflict) return null;

  return (
    <div
      className="nv-modal fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="segment-conflict-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#212b27] text-[#e3e2da] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#3a4943] bg-[#18201d] px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 id="segment-conflict-title" className="text-lg font-medium text-[#e3e2da]">
                Xung đột chỉnh sửa ở đoạn #{(conflict.orderIndex ?? 0) + 1}
              </h2>
              <p className="mt-1 text-xs text-[#aeb9b3]">
                Đoạn này vừa được cập nhật trên máy chủ. Hãy chọn giữ bản của bạn hoặc cập nhật theo bản trên máy chủ.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại xung đột"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3a4943] text-[#aeb9b3] hover:text-[#e3e2da]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {conflict.originalText && (
            <div className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3.5 text-xs text-[#aeb9b3]">
              <p className="font-semibold text-[#9fc7b8]">Nguyên tác</p>
              <p className="mt-1.5 whitespace-pre-wrap leading-6 text-[#e3e2da]/90">{conflict.originalText}</p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-[#9fc7b8]/40 bg-[#18201d] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9fc7b8]">Bản của tôi (chưa lưu)</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#e3e2da]">
                {conflict.localText || '(Trống)'}
              </p>
            </section>
            <section className="rounded-xl border border-amber-500/40 bg-[#18201d] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-300">Bản trên máy chủ</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#e3e2da]">
                {conflict.serverSegment?.translatedText || '(Trống)'}
              </p>
            </section>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#3a4943] pt-4">
            <button
              type="button"
              disabled={resolving}
              onClick={onUseServer}
              className="min-h-11 rounded-xl border border-[#3a4943] bg-[#18201d] px-4 text-sm font-medium text-[#e3e2da] hover:border-[#9fc7b8]/50 disabled:opacity-50"
            >
              Dùng bản server
            </button>
            <button
              type="button"
              disabled={resolving}
              onClick={onKeepMine}
              className="min-h-11 rounded-xl bg-[#9fc7b8] px-4 text-sm font-semibold text-[#18201d] hover:bg-[#b8dacd] disabled:opacity-50"
            >
              {resolving ? 'Đang lưu...' : 'Giữ bản của tôi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

