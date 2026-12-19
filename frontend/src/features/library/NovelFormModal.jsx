import React from 'react';
import { Image } from 'lucide-react';
import Modal, { FormField } from '../../components/Modal';
import { UI_INPUT_CLASS } from '../../config/constants';

export default function NovelFormModal({ novelForm, genres, saving, onChange, onSubmit, onClose }) {
  return (
    <Modal title={novelForm.id ? 'Chỉnh sửa tiểu thuyết' : 'Tạo tiểu thuyết mới'} onClose={onClose}>
      <form onSubmit={onSubmit} className="p-6 space-y-5">
        <FormField label="Tên tiểu thuyết">
          <input
            className={UI_INPUT_CLASS}
            required
            maxLength="200"
            value={novelForm.title}
            onChange={(e) => onChange({ ...novelForm, title: e.target.value })}
          />
        </FormField>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Tên nguyên tác">
            <input
              className={UI_INPUT_CLASS}
              value={novelForm.originalTitle || ''}
              onChange={(e) => onChange({ ...novelForm, originalTitle: e.target.value })}
            />
          </FormField>
          <FormField label="Tác giả">
            <input
              className={UI_INPUT_CLASS}
              value={novelForm.author || ''}
              onChange={(e) => onChange({ ...novelForm, author: e.target.value })}
            />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_120px] sm:items-end">
          <FormField label="URL ảnh bìa">
            <input
              className={UI_INPUT_CLASS}
              type="url"
              value={novelForm.coverUrl || ''}
              onChange={(e) => onChange({ ...novelForm, coverUrl: e.target.value })}
              placeholder="https://..."
            />
          </FormField>
          <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#3a4943] bg-[#18201d]">
            {novelForm.coverUrl ? (
              <img src={novelForm.coverUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center"><Image className="h-6 w-6 text-[#aeb9b3]" /></div>
            )}
          </div>
        </div>
        <FormField label="Mô tả tóm tắt">
          <textarea
            className={`${UI_INPUT_CLASS} min-h-28 py-3`}
            value={novelForm.description || ''}
            onChange={(e) => onChange({ ...novelForm, description: e.target.value })}
          />
        </FormField>
        <fieldset>
          <legend className="text-xs font-medium text-[#aeb9b3]">Thể loại</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {genres.map((genre) => {
              const checked = novelForm.genreIds?.includes(genre.id);
              return (
                <label
                  key={genre.id}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm ${
                    checked ? 'border-[#9fc7b8]/60 bg-[#9fc7b8]/10 text-[#e3e2da]' : 'border-[#3a4943] bg-[#18201d] text-[#aeb9b3]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onChange((current) => ({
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
          <FormField label="Ngôn ngữ gốc">
            <select className={UI_INPUT_CLASS} value={novelForm.sourceLanguage} onChange={(e) => onChange({ ...novelForm, sourceLanguage: e.target.value })}>
              <option value="zh">Tiếng Trung</option>
              <option value="en">Tiếng Anh</option>
            </select>
          </FormField>
          <FormField label="Ngôn ngữ đích">
            <select className={UI_INPUT_CLASS} value={novelForm.targetLanguage} onChange={(e) => onChange({ ...novelForm, targetLanguage: e.target.value })}>
              <option value="vi">Tiếng Việt</option>
            </select>
          </FormField>
          <FormField label="Trạng thái">
            <select className={UI_INPUT_CLASS} value={novelForm.status} onChange={(e) => onChange({ ...novelForm, status: e.target.value })}>
              <option value="DRAFT">Bản nháp</option>
              <option value="ONGOING">Đang thực hiện</option>
              <option value="COMPLETED">Hoàn thành</option>
            </select>
          </FormField>
          <FormField label="Phạm vi dự án">
            <select className={UI_INPUT_CLASS} value={novelForm.visibility || 'PRIVATE'} onChange={(e) => onChange({ ...novelForm, visibility: e.target.value })}>
              <option value="PRIVATE">Riêng tư</option>
              <option value="TEAM">Nội bộ nhóm</option>
              <option value="PUBLIC">Công khai</option>
            </select>
          </FormField>
        </div>
        <button disabled={saving} className="min-h-11 w-full rounded-xl bg-[#9fc7b8] text-[#18201d] text-sm font-semibold hover:bg-[#b8dacd] disabled:opacity-60">
          {saving ? 'Đang lưu...' : 'Lưu tiểu thuyết'}
        </button>
      </form>
    </Modal>
  );
}

