import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: 'Chưa dịch',
  TRANSLATING: 'Đang dịch',
  PARTIAL: 'Dịch một phần',
  TRANSLATED: 'Đã dịch',
  REVIEWED: 'Đã duyệt',
  FAILED: 'Dịch thất bại',
  PUBLISHED: 'Đã xuất bản',
};

export default function ChapterSidebar({ novel, activeChapterId, onOpenChapter }) {
  const [query, setQuery] = useState('');
  const [onlyNeedsAttention, setOnlyNeedsAttention] = useState(false);
  const chapters = useMemo(() => novel?.chapters || [], [novel?.chapters]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi');
    return chapters.filter((chapter) => {
      const matchesQuery = !normalized
        || chapter.title.toLocaleLowerCase('vi').includes(normalized)
        || String(chapter.chapterNumber).includes(normalized);
      const needsAttention = ['FAILED', 'PARTIAL', 'TRANSLATING'].includes(chapter.status)
        || Number(chapter.progressPercent || 0) < 100;
      return matchesQuery && (!onlyNeedsAttention || needsAttention);
    });
  }, [chapters, onlyNeedsAttention, query]);
  const completed = chapters.filter((chapter) => ['REVIEWED', 'PUBLISHED'].includes(chapter.status)).length;
  const translated = chapters.filter((chapter) => ['TRANSLATED', 'REVIEWED', 'PUBLISHED'].includes(chapter.status)).length;
  const progress = chapters.length ? Math.round((completed / chapters.length) * 100) : 0;

  return (
    <aside className="editor-chapter-sidebar">
      <div className="editor-project-summary">
        <span className="editor-side-label">Tác phẩm của bạn</span>
        <h2>{novel?.title || 'Tiểu thuyết'}</h2>
        <div className="editor-project-metrics">
          <div><strong>{chapters.length}</strong><span>Chương</span></div>
          <div><strong>{translated}</strong><span>Đã dịch</span></div>
          <div><strong>{completed}</strong><span>Đã duyệt</span></div>
        </div>
        <div className="editor-project-progress">
          <span><span>{completed}/{chapters.length} chương hoàn tất</span><strong>{progress}%</strong></span>
          <i><i style={{ width: `${progress}%` }} /></i>
        </div>
      </div>

      <div className="editor-chapter-search">
        <Search className="h-4 w-4" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Tìm tên hoặc số chương" placeholder="Tìm tên hoặc số chương..." />
      </div>

      <button type="button" onClick={() => setOnlyNeedsAttention((value) => !value)} className={`editor-attention-filter ${onlyNeedsAttention ? 'is-active' : ''}`}>
        <AlertTriangle className="h-3.5 w-3.5" />
        {onlyNeedsAttention ? 'Hiện tất cả chương' : 'Chương cần xử lý'}
        <span>{chapters.filter((chapter) => Number(chapter.progressPercent || 0) < 100).length}</span>
      </button>

      <nav className="editor-chapter-list" aria-label="Danh sách chương">
        {filtered.map((chapter) => {
          const active = chapter.id === activeChapterId;
          const done = ['REVIEWED', 'PUBLISHED'].includes(chapter.status);
          return (
            <button key={chapter.id} type="button" onClick={() => onOpenChapter(chapter.id)} className={active ? 'is-active' : ''}>
              <span className="editor-chapter-number">{chapter.chapterNumber}.</span>
              <span className="editor-chapter-copy">
                <strong>{chapter.title}</strong>
                <small>{STATUS_LABELS[chapter.status] || chapter.status}</small>
              </span>
              <span className="editor-chapter-percent">{done ? <CheckCircle2 className="h-3.5 w-3.5" /> : `${chapter.progressPercent || 0}%`}</span>
            </button>
          );
        })}
        {filtered.length === 0 && <p className="editor-chapter-empty">Không có chương phù hợp.</p>}
      </nav>
    </aside>
  );
}
