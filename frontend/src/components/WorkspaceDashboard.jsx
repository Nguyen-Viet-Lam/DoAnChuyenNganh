import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, BookCheck, BookOpen, Bot, ChevronRight, CircleGauge,
  Clock3, Library, LoaderCircle, ShieldCheck, UsersRound,
} from 'lucide-react';
import { dashboardApi } from '../services/api';

const statusLabels = {
  DRAFT: 'Bản nháp', TRANSLATING: 'Đang dịch', PARTIAL: 'Dịch dở', TRANSLATED: 'Đã dịch',
  REVIEWED: 'Đã duyệt', FAILED: 'Lỗi', PUBLISHED: 'Đã xuất bản',
};

function Metric({ icon: Icon, label, value, note }) {
  return (
    <article className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#18201d] text-[#9fc7b8]"><Icon className="h-4.5 w-4.5" /></span>
      <p className="mt-5 text-sm text-[#aeb9b3]">{label}</p>
      <p className="mt-1 text-3xl font-medium tracking-tight">{value}</p>
      {note && <p className="mt-2 text-xs text-[#aeb9b3]">{note}</p>}
    </article>
  );
}

export default function WorkspaceDashboard({ user, onOpenEditor, onOpenReader }) {
  const [summary, setSummary] = useState(null);
  const [adminSummary, setAdminSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const requests = [dashboardApi.getMine()];
    if (user.role === 'ADMIN') requests.push(dashboardApi.getAdmin());
    Promise.all(requests)
      .then(([mine, admin]) => {
        if (!active) return;
        setSummary(mine.data.data);
        if (admin) setAdminSummary(admin.data.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Không thể tải tổng quan công việc');
      });
    return () => { active = false; };
  }, [user.role]);

  if (error) return <main className="wrap py-12"><p role="alert" className="rounded-xl border border-rose-500/35 bg-[#3a2226] px-4 py-3 text-rose-200">{error}</p></main>;
  if (!summary) return <main className="flex min-h-[60vh] items-center justify-center"><LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" /></main>;

  const completed = summary.completedSegments || 0;
  const segmentProgress = summary.totalSegments ? Math.round((completed / summary.totalSegments) * 100) : 0;

  return (
    <main className="wrap pb-20 pt-10 sm:pt-14">
      <header className="max-w-3xl">
        <p className="text-sm font-medium text-[#9fc7b8]">Không gian của {user.displayName}</p>
        <h1 className="mt-3 text-4xl font-medium tracking-tight sm:text-5xl">Tổng quan công việc</h1>
        <p className="mt-4 text-base leading-7 text-[#aeb9b3]">Theo dõi tiến độ dịch, chất lượng bản thảo và các chương vừa cập nhật trong một nơi.</p>
      </header>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Chỉ số công việc">
        <Metric icon={Library} label="Dự án sở hữu" value={summary.totalNovels} note={`${summary.totalChapters} chương`} />
        <Metric icon={CircleGauge} label="Tiến độ phân đoạn" value={`${segmentProgress}%`} note={`${completed}/${summary.totalSegments} hoàn tất`} />
        <Metric icon={AlertTriangle} label="Vấn đề QA đang mở" value={summary.openQaIssues} note={`${summary.failedSegments} phân đoạn lỗi`} />
        <Metric icon={Bot} label="Lượt AI hôm nay" value={summary.aiCallsToday} note={`${summary.readingCount} truyện đang đọc`} />
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,.75fr)]">
        <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4"><div><p className="text-sm text-[#9fc7b8]">Dòng công việc</p><h2 className="mt-1 text-2xl font-medium">Trạng thái chương</h2></div><BookCheck className="h-5 w-5 text-[#9fc7b8]" /></div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries(summary.chapterStatuses).map(([status, count]) => (
              <div key={status} className="rounded-xl border border-[#3a4943] bg-[#18201d] px-4 py-3"><p className="text-xs text-[#aeb9b3]">{statusLabels[status] || status}</p><p className="mt-1 text-xl font-medium">{count}</p></div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-sm text-[#9fc7b8]">Gần đây</p><h2 className="mt-1 text-2xl font-medium">Chương vừa sửa</h2></div><Clock3 className="h-5 w-5 text-[#9fc7b8]" /></div>
          <div className="mt-5 divide-y divide-[#3a4943]">
            {summary.recentChapters.map((chapter) => (
              <button key={chapter.id} type="button" onClick={() => onOpenEditor(chapter.id)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left hover:text-[#9fc7b8]">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{chapter.title}</span><small className="block truncate text-[#aeb9b3]">{chapter.novel.title} · {statusLabels[chapter.status]}</small></span><ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            ))}
            {summary.recentChapters.length === 0 && <p className="py-8 text-sm text-[#aeb9b3]">Chưa có chương nào. Hãy tạo dự án đầu tiên trong Thư viện.</p>}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-[#9fc7b8]">Theo dự án</p><h2 className="mt-1 text-2xl font-medium">Tiến độ dịch</h2></div><button type="button" onClick={onOpenReader} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#3a4943] px-4 text-sm font-medium hover:border-[#9fc7b8]/50"><BookOpen className="h-4 w-4 text-[#9fc7b8]" /> Tiếp tục đọc</button></div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {summary.projects.map((project) => (
            <article key={project.id} className="rounded-xl border border-[#3a4943] bg-[#18201d] p-4"><div className="flex items-center justify-between gap-4"><h3 className="truncate font-medium">{project.title}</h3><span className="text-sm text-[#9fc7b8]">{project.progressPercent}%</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#2b3732]"><span className="block h-full rounded-full bg-[#9fc7b8]" style={{ width: `${project.progressPercent}%` }} /></div><p className="mt-2 text-xs text-[#aeb9b3]">{project.totalChapters} chương</p></article>
          ))}
          {summary.projects.length === 0 && <p className="text-sm text-[#aeb9b3]">Chưa có dự án để thống kê.</p>}
        </div>
      </section>

      {adminSummary && (
        <section className="mt-10 border-t border-[#3a4943] pt-10">
          <div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-[#9fc7b8]" /><div><p className="text-sm text-[#9fc7b8]">Quản trị hệ thống</p><h2 className="mt-1 text-2xl font-medium">Sức khỏe nội dung</h2></div></div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric icon={UsersRound} label="Tài khoản" value={adminSummary.totalUsers} note={`${adminSummary.lockedUsers} đang khóa`} /><Metric icon={Library} label="Tổng dự án" value={adminSummary.totalNovels} /><Metric icon={BookOpen} label="Tổng chương" value={adminSummary.totalChapters} /><Metric icon={BookCheck} label="Đã xuất bản" value={adminSummary.publishedChapters} /></div>
        </section>
      )}
    </main>
  );
}
