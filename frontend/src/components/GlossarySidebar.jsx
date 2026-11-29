import React, { useState } from 'react';
import { X, Search, Tag, User, MapPin, Zap, Shield, Sparkles, Pencil, Plus, Trash2, LoaderCircle } from 'lucide-react';
import { glossaryApi } from '../services/api';

const CATEGORY_MAP = {
  CHARACTER: { label: 'Nhân vật', icon: User, color: 'text-sky-200 bg-[#1a2c38] border-sky-500/30' },
  LOCATION: { label: 'Địa danh', icon: MapPin, color: 'text-emerald-300 bg-[#1f352d] border-emerald-500/30' },
  SKILL: { label: 'Chiêu thức', icon: Zap, color: 'text-amber-300 bg-[#3a3020] border-amber-500/30' },
  ITEM: { label: 'Pháp bảo', icon: Shield, color: 'text-teal-200 bg-[#1a302e] border-teal-500/30' },
  REALM: { label: 'Cảnh giới', icon: Sparkles, color: 'text-rose-300 bg-[#3a2226] border-rose-500/30' },
  OTHER: { label: 'Khác', icon: Tag, color: 'text-[#aeb9b3] bg-[#18201d] border-[#3a4943]' },
};

const EMPTY_TERM = { originalTerm: '', vietnameseTerm: '', category: 'CHARACTER', notes: '' };

export default function GlossarySidebar({ glossary = [], novelId, onClose, onInsertTerm, onChanged, onNotify }) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [termForm, setTermForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const filtered = glossary.filter((term) => {
    const matchCat = selectedCategory === 'ALL' || term.category === selectedCategory;
    const matchText =
      term.originalTerm?.toLowerCase().includes(search.toLowerCase()) ||
      term.vietnameseTerm?.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchText;
  });

  const saveTerm = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (termForm.id) await glossaryApi.updateTerm(termForm.id, termForm);
      else await glossaryApi.createTerm(novelId, termForm);
      setTermForm(null);
      await onChanged?.();
      onNotify?.(termForm.id ? 'Đã cập nhật thuật ngữ' : 'Đã thêm thuật ngữ');
    } catch (error) {
      onNotify?.(error.response?.data?.message || 'Không thể lưu thuật ngữ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteTerm = async (term) => {
    if (!window.confirm(`Xóa thuật ngữ “${term.originalTerm}”?`)) return;
    try {
      await glossaryApi.deleteTerm(term.id);
      await onChanged?.();
      onNotify?.('Đã xóa thuật ngữ');
    } catch (error) {
      onNotify?.(error.response?.data?.message || 'Không thể xóa thuật ngữ', 'error');
    }
  };

  return (
    <aside className="z-20 flex w-full flex-col border-l border-[#3a4943] bg-[#212b27] xl:sticky xl:top-[146px] xl:h-[calc(100vh-146px)] xl:w-80">
      <div className="p-4 border-b border-[#3a4943] flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium text-[#e3e2da]">Bảng Thuật Ngữ</h2>
          <p className="text-xs text-[#aeb9b3] mt-0.5">{glossary.length} từ vựng chuẩn của truyện</p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setTermForm({ ...EMPTY_TERM })} aria-label="Thêm thuật ngữ" className="min-h-10 min-w-10 rounded-lg border border-[#9fc7b8]/35 bg-[#18201d] p-2 text-[#9fc7b8] hover:bg-[#9fc7b8]/10"><Plus className="w-4 h-4" /></button>
          <button type="button" onClick={onClose} aria-label="Đóng bảng thuật ngữ" className="min-h-10 min-w-10 rounded-lg border border-[#3a4943] bg-[#18201d] p-2 text-[#aeb9b3] hover:text-[#e3e2da]"><X className="w-4 h-4" /></button>
        </div>
      </div>

      {termForm && (
        <form onSubmit={saveTerm} className="space-y-2.5 border-b border-[#3a4943] bg-[#18201d] p-3">
          <div className="flex items-center justify-between">
            <strong className="text-xs text-[#e3e2da]">{termForm.id ? 'Sửa thuật ngữ' : 'Thêm thuật ngữ'}</strong>
            <button type="button" onClick={() => setTermForm(null)} className="text-[11px] text-[#aeb9b3] hover:text-[#e3e2da]">Hủy</button>
          </div>
          <input required maxLength="200" value={termForm.originalTerm} onChange={(event) => setTermForm({ ...termForm, originalTerm: event.target.value })} placeholder="Từ gốc" className="min-h-10 w-full rounded-lg border border-[#3a4943] bg-[#212b27] px-3 text-xs text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none" />
          <input required maxLength="200" value={termForm.vietnameseTerm} onChange={(event) => setTermForm({ ...termForm, vietnameseTerm: event.target.value })} placeholder="Cách dịch tiếng Việt" className="min-h-10 w-full rounded-lg border border-[#3a4943] bg-[#212b27] px-3 text-xs text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none" />
          <select value={termForm.category} onChange={(event) => setTermForm({ ...termForm, category: event.target.value })} className="min-h-10 w-full rounded-lg border border-[#3a4943] bg-[#212b27] px-3 text-xs text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none">
            {Object.entries(CATEGORY_MAP).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
          </select>
          <textarea value={termForm.notes || ''} onChange={(event) => setTermForm({ ...termForm, notes: event.target.value })} placeholder="Ghi chú sử dụng" className="min-h-20 w-full rounded-lg border border-[#3a4943] bg-[#212b27] px-3 py-2 text-xs text-[#e3e2da] focus:border-[#9fc7b8] focus:outline-none" />
          <button disabled={saving} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#9fc7b8] text-xs font-semibold text-[#18201d] disabled:opacity-60">
            {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{saving ? 'Đang lưu' : 'Lưu thuật ngữ'}
          </button>
        </form>
      )}

      <div className="p-3 border-b border-[#3a4943] space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#aeb9b3] absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Tìm từ gốc hoặc từ dịch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-[#3a4943] bg-[#18201d] py-2.5 pl-8 pr-3 text-xs text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px]">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-[#9fc7b8] text-[#18201d] font-semibold'
                : 'bg-[#18201d] text-[#aeb9b3] hover:text-[#e3e2da]'
            }`}
          >
            Tất cả
          </button>
          {Object.entries(CATEGORY_MAP).map(([key, item]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedCategory(key)}
              className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors ${
                selectedCategory === key
                  ? 'bg-[#9fc7b8] text-[#18201d] font-semibold'
                  : 'bg-[#18201d] text-[#aeb9b3] hover:text-[#e3e2da]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#aeb9b3]">Không tìm thấy thuật ngữ phù hợp</div>
        ) : (
          filtered.map((term) => {
            const cat = CATEGORY_MAP[term.category] || CATEGORY_MAP.OTHER;
            const CatIcon = cat.icon;
            return (
              <div
                key={term.id || term.originalTerm}
                className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3 text-xs transition-colors hover:border-[#9fc7b8]/45"
              >
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${cat.color}`}>
                    <CatIcon className="w-2.5 h-2.5" />
                    {cat.label}
                  </span>
                  <span className="flex items-center gap-1">
                    {onInsertTerm && <button type="button" onClick={() => onInsertTerm(term.vietnameseTerm)} className="text-[11px] font-medium text-[#9fc7b8] hover:underline">Chèn</button>}
                    <button type="button" onClick={() => setTermForm({ ...term })} aria-label={`Sửa ${term.originalTerm}`} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#aeb9b3] hover:bg-[#26312d] hover:text-[#e3e2da]"><Pencil className="h-3 w-3" /></button>
                    <button type="button" onClick={() => deleteTerm(term)} aria-label={`Xóa ${term.originalTerm}`} className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-300 hover:bg-[#3a2226]"><Trash2 className="h-3 w-3" /></button>
                  </span>
                </div>
                <div className="font-medium text-[#e3e2da]">{term.originalTerm}</div>
                <div className="font-medium text-[#9fc7b8] mt-0.5">→ {term.vietnameseTerm}</div>
                {term.notes && <div className="text-[11px] text-[#aeb9b3] mt-1 italic">{term.notes}</div>}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
