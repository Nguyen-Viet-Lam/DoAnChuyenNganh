import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronRight, CircleAlert, Search } from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: 'Chưa dịch', TRANSLATING: 'Đang dịch', PARTIAL: 'Dịch một phần', TRANSLATED: 'Đã dịch',
  REVIEWED: 'Đã duyệt', FAILED: 'Dịch thất bại', PUBLISHED: 'Đã xuất bản',
};

export default function ChapterSidebar({ novel, activeChapterId, onOpenChapter }) {
  const [query, setQuery] = useState('');
  const chapters = useMemo(() => novel?.chapters || [], [novel?.chapters]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi');
    return chapters.filter((chapter) => !normalized
      || chapter.title.toLocaleLowerCase('vi').includes(normalized)
      || String(chapter.chapterNumber).includes(normalized));
  }, [chapters, query]);
  const completed = chapters.filter((chapter) => ['REVIEWED', 'PUBLISHED'].includes(chapter.status)).length;

  return (
    <aside className="hidden w-[276px] shrink-0 border-r border-[#3a4943] bg-[#1d2723] xl:flex xl:max-h-[calc(100vh-145px)] xl:flex-col xl:sticky xl:top-[145px]">
      <div className="border-b border-[#3a4943] p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#9fc7b8]/25 bg-[#18201d] text-[#9fc7b8]"><BookOpen className="h-4 w-4" /></span>
          <div className="min-w-0"><p className="text-[11px] uppercase tracking-[0.12em] text-[#aeb9b3]">Mục lục dự án</p><h2 className="mt-1 truncate text-sm font-medium text-[#e3e2da]">{novel?.title}</h2><p className="mt-1 text-[11px] text-[#aeb9b3]">{completed}/{chapters.length} chương đã duyệt</p></div>
        </div>
        <div className="relative mt-4"><Search className="absolute left-3 top-3 h-3.5 w-3.5 text-[#aeb9b3]" /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Tìm chương" placeholder="Tìm chương..." className="min-h-10 w-full rounded-xl border border-[#3a4943] bg-[#18201d] pl-9 pr-3 text-xs text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none" /></div>
      </div>
      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="Danh sách chương">
        {filtered.map((chapter) => {
          const active = chapter.id === activeChapterId;
          return <button key={chapter.id} type="button" onClick={() => onOpenChapter(chapter.id)} className={`group w-full rounded-xl border px-3 py-3 text-left transition-colors ${active ? 'border-[#9fc7b8]/50 bg-[#9fc7b8]/12' : 'border-transparent hover:border-[#3a4943] hover:bg-[#212b27]'}`}>
            <div className="flex items-center gap-2"><span className={`text-[11px] font-mono ${active ? 'text-[#9fc7b8]' : 'text-[#aeb9b3]'}`}>#{chapter.chapterNumber}</span><span className="min-w-0 flex-1 truncate text-xs font-medium text-[#e3e2da]">{chapter.title}</span><ChevronRight className={`h-3.5 w-3.5 ${active ? 'text-[#9fc7b8]' : 'text-[#aeb9b3] opacity-0 group-hover:opacity-100'}`} /></div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px]"><span className="flex items-center gap-1 text-[#aeb9b3]">{chapter.status === 'FAILED' ? <CircleAlert className="h-3 w-3 text-rose-600" /> : ['REVIEWED', 'PUBLISHED'].includes(chapter.status) ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : null}{STATUS_LABELS[chapter.status] || chapter.status}</span><span className="tabular-nums text-[#aeb9b3]">{chapter.progressPercent}%</span></div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#34423d]"><div className="h-full rounded-full bg-[#9fc7b8]" style={{ width: `${chapter.progressPercent}%` }} /></div>
          </button>;
        })}
      </nav>
    </aside>
  );
}
