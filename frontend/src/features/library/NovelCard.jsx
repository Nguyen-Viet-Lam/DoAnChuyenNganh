import React from 'react';
import { ChevronRight, Image, Pencil, Trash2 } from 'lucide-react';
import { NOVEL_STATUS_LABELS } from '../../config/constants';
import TranslationProgress from '../../components/TranslationProgress';

export default function NovelCard({ novel, onOpen, onEdit, onDelete }) {
  return (
    <article className="nv-novel-card nv-library-glass group flex min-w-0 flex-col justify-between">
      <button type="button" onClick={() => onOpen(novel)} className="nv-novel-card-open w-full text-left bg-transparent">
        <div className="nv-novel-card-summary flex items-start gap-4">
          <div className="h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-[#3a4943] bg-[#18201d]">
            {novel.coverUrl ? (
              <img src={novel.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[radial-gradient(circle_at_30%_20%,rgba(159,199,184,0.18),transparent_55%)] px-1 text-center">
                <Image className="h-5 w-5 text-[#9fc7b8]/65" />
                <span className="text-[10px] font-mono uppercase text-[#aeb9b3]/70">
                  {novel.sourceLanguage}→{novel.targetLanguage}
                </span>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-medium text-[#9fc7b8] bg-[#18201d] border border-[#9fc7b8]/25 rounded-lg px-2.5 py-1">
                {NOVEL_STATUS_LABELS[novel.status] || novel.status}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0 text-[#aeb9b3] group-hover:text-[#9fc7b8] group-hover:translate-x-0.5 transition-all" />
            </div>
            <h2 className="text-lg font-medium leading-snug text-[#e3e2da] mt-2.5 line-clamp-2 group-hover:text-[#9fc7b8] transition-colors">
              {novel.title}
            </h2>
            <p className="text-xs text-[#aeb9b3] mt-1 truncate">{novel.author || 'Chưa cập nhật tác giả'}</p>
            {novel.genres?.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {novel.genres.slice(0, 3).map((genre) => (
                  <span key={genre.id} className="rounded-md border border-[#3a4943] bg-[#18201d] px-2 py-0.5 text-[11px] text-[#aeb9b3]">
                    {genre.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="nv-novel-card-meta mt-4 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#aeb9b3]">
          <span><strong className="text-[#e3e2da] font-medium">{novel.totalChapters}</strong> chương</span>
          <span>·</span>
          <span><strong className="text-[#e3e2da] font-medium">{novel.totalGlossaryTerms}</strong> thuật ngữ</span>
        </div>
        <TranslationProgress item={novel} className="mt-3" />
      </button>

      {novel.accessRole === 'OWNER' && (
        <div className="mt-4 pt-3.5 border-t border-[#3a4943] flex gap-2">
          <button
            type="button"
            onClick={() => onEdit(novel)}
            className="nv-novel-card-action min-h-11 flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#e3e2da] bg-[#18201d] hover:border-[#4c5d56] border border-[#3a4943] rounded-xl"
          >
            <Pencil className="w-3.5 h-3.5" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => onDelete(novel)}
            className="nv-novel-card-action min-h-11 flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-rose-300 bg-[#3a2226] hover:bg-rose-500/20 border border-rose-500/25 rounded-xl"
          >
            <Trash2 className="h-3.5 w-3.5" /> Xóa
          </button>
        </div>
      )}
    </article>
  );
}

