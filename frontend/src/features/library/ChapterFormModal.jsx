import React from 'react';
import { Upload } from 'lucide-react';
import Modal, { FormField } from '../../components/Modal';
import { CHAPTER_STATUS_LABELS, UI_INPUT_CLASS } from '../../config/constants';

export default function ChapterFormModal({
  chapterForm,
  detectedChapters,
  saving,
  onChange,
  onImportTxt,
  onBatchImport,
  onSubmit,
  onClose,
}) {
  return (
    <Modal title={chapterForm.id ? 'Chỉnh sửa chương' : 'Tạo chương mới'} onClose={onClose}>
      <form onSubmit={onSubmit} className="p-6 space-y-5">
        {detectedChapters.length >= 2 && !chapterForm.id && (
          <div className="flex flex-col gap-3 rounded-xl border border-[#9fc7b8]/35 bg-[#18201d] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#e3e2da]">
              <p className="font-semibold text-[#9fc7b8]">Phát hiện {detectedChapters.length} chương trong file TXT</p>
              <p className="mt-1 text-[#aeb9b3]">Có thể tách thành {detectedChapters.length} chương riêng hoặc giữ nguyên làm 1 chương.</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onBatchImport}
              className="min-h-10 shrink-0 rounded-lg bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd] disabled:opacity-60"
            >
              Nhập {detectedChapters.length} chương
            </button>
          </div>
        )}
        <div className="grid sm:grid-cols-[140px_1fr] gap-4">
          <FormField label="Số chương">
            <input
              className={UI_INPUT_CLASS}
              type="number"
              min="1"
              value={chapterForm.chapterNumber}
              onChange={(e) => onChange({ ...chapterForm, chapterNumber: e.target.value })}
              placeholder="Tự động"
            />
          </FormField>
          <FormField label="Tiêu đề chương">
            <input
              className={UI_INPUT_CLASS}
              required
              maxLength="200"
              value={chapterForm.title}
              onChange={(e) => onChange({ ...chapterForm, title: e.target.value })}
            />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#9fc7b8]/45 bg-[#18201d] px-4 text-sm font-semibold text-[#9fc7b8] hover:border-[#9fc7b8]">
            <Upload className="h-4 w-4" /> Nhập nội dung từ TXT
            <input type="file" accept=".txt,text/plain" className="sr-only" onChange={onImportTxt} />
          </label>
          <FormField label="Trạng thái">
            <select
              className={UI_INPUT_CLASS}
              value={chapterForm.status || 'DRAFT'}
              onChange={(e) => onChange({ ...chapterForm, status: e.target.value })}
            >
              {Object.entries(CHAPTER_STATUS_LABELS)
                .filter(([value]) => !['REVIEWED', 'PUBLISHED'].includes(value) || chapterForm.status === value)
                .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </FormField>
        </div>
        <p className="text-xs text-[#aeb9b3]">
          File TXT mã hóa UTF-8, tối đa 1 MB. Nội dung được đưa vào ô nguyên tác để bạn kiểm tra trước khi lưu.
        </p>
        <FormField label="Nội dung nguyên tác (tiếng Trung / tiếng Anh)">
          <textarea
            className={`${UI_INPUT_CLASS} min-h-64 py-3 leading-6`}
            required
            value={chapterForm.originalContent}
            onChange={(e) => onChange({ ...chapterForm, originalContent: e.target.value })}
          />
        </FormField>
        <button disabled={saving} className="min-h-11 w-full rounded-xl bg-[#9fc7b8] text-[#18201d] text-sm font-semibold hover:bg-[#b8dacd] disabled:opacity-60">
          {saving ? 'Đang lưu...' : 'Lưu chương'}
        </button>
      </form>
    </Modal>
  );
}

