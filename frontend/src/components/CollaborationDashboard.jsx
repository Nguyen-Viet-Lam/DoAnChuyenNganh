import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, BookOpen, ChevronRight, Eye, Globe2,
  LoaderCircle, LockKeyhole, Search, ShieldCheck, Trash2, UserPlus, UsersRound,
} from 'lucide-react';
import { projectApi } from '../services/api';

const ROLE_LABELS = { OWNER: 'Chủ dự án', EDITOR: 'Dịch giả', REVIEWER: 'Biên tập viên', VIEWER: 'Theo dõi', PUBLIC: 'Khách xem' };
const VISIBILITY_LABELS = { PRIVATE: 'Riêng tư', TEAM: 'Nội bộ nhóm', PUBLIC: 'Công khai' };
const CHAPTER_LABELS = { DRAFT: 'Bản nháp', TRANSLATING: 'Đang dịch', PARTIAL: 'Dịch một phần', TRANSLATED: 'Đã dịch', REVIEWED: 'Đã duyệt', FAILED: 'Lỗi', PUBLISHED: 'Đã xuất bản' };
const inputClass = 'min-h-11 w-full rounded-xl border border-[#3a4943] bg-[#18201d] px-3.5 text-sm text-[#e3e2da] placeholder-[#aeb9b3]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

function VisibilityIcon({ value, className = 'h-4 w-4' }) {
  if (value === 'PUBLIC') return <Globe2 className={className} />;
  if (value === 'TEAM') return <UsersRound className={className} />;
  return <LockKeyhole className={className} />;
}

export default function CollaborationDashboard({ onOpenEditor, onNotify }) {
  const [projects, setProjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [visibility, setVisibility] = useState('');
  const [memberForm, setMemberForm] = useState({ email: '', role: 'EDITOR' });
  const [saving, setSaving] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await projectApi.getProjects();
      setProjects(response.data.data || []);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải dashboard cộng tác', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    // Initial remote collaboration dashboard load.
    // oxlint-disable-next-line react/set-state-in-effect
    loadProjects();
  }, [loadProjects]);

  const openProject = async (id) => {
    setDetailLoading(true);
    try {
      const response = await projectApi.getDashboard(id);
      setSelected(response.data.data);
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể tải dự án', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi');
    return projects.filter((project) => {
      const matchesQuery = !normalized || [project.title, project.author, project.owner?.displayName]
        .some((value) => value?.toLocaleLowerCase('vi').includes(normalized));
      return matchesQuery && (!visibility || project.visibility === visibility);
    });
  }, [projects, query, visibility]);

  const refreshSelected = async () => {
    if (!selected) return;
    await Promise.all([openProject(selected.id), loadProjects()]);
  };

  const addMember = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await projectApi.addMember(selected.id, memberForm);
      setMemberForm({ email: '', role: 'EDITOR' });
      onNotify('Đã thêm thành viên vào dự án');
      await refreshSelected();
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể thêm thành viên', 'error');
    } finally { setSaving(false); }
  };

  const changeRole = async (memberId, role) => {
    try {
      await projectApi.updateMember(selected.id, memberId, role);
      onNotify('Đã cập nhật vai trò');
      await refreshSelected();
    } catch (error) { onNotify(error.response?.data?.message || 'Không thể cập nhật vai trò', 'error'); }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`Xóa ${member.user.displayName} khỏi dự án?`)) return;
    try {
      await projectApi.removeMember(selected.id, member.id);
      onNotify('Đã xóa thành viên khỏi dự án');
      await refreshSelected();
    } catch (error) { onNotify(error.response?.data?.message || 'Không thể xóa thành viên', 'error'); }
  };

  const updateVisibility = async (value) => {
    try {
      await projectApi.updateSettings(selected.id, value);
      onNotify('Đã cập nhật phạm vi dự án');
      await refreshSelected();
    } catch (error) { onNotify(error.response?.data?.message || 'Không thể đổi phạm vi dự án', 'error'); }
  };

  if (detailLoading) return <main className="wrap py-24 flex justify-center"><LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" /></main>;

  if (selected) {
    const canManage = selected.accessRole === 'OWNER';
    const canOpenEditor = ['OWNER', 'EDITOR', 'REVIEWER'].includes(selected.accessRole);
    const activeIssues = selected.chapters.reduce((sum, chapter) => sum + chapter.openQaIssues, 0);
    return (
      <main className="wrap py-8">
        <div className="space-y-7">
        <button type="button" onClick={() => setSelected(null)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#3a4943] px-3.5 text-sm text-[#aeb9b3] hover:text-[#e3e2da]">
          <ArrowLeft className="h-4 w-4" /> Tất cả dự án
        </button>

        <section className="grid gap-6 rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#9fc7b8]/30 bg-[#18201d] px-2.5 py-1.5 text-[#9fc7b8]"><ShieldCheck className="h-3.5 w-3.5" /> {ROLE_LABELS[selected.accessRole]}</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a4943] px-2.5 py-1.5 text-[#aeb9b3]"><VisibilityIcon value={selected.visibility} className="h-3.5 w-3.5" /> {VISIBILITY_LABELS[selected.visibility]}</span>
            </div>
            <h1 className="mt-4 text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-4xl">{selected.title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#aeb9b3]">{selected.description || 'Dự án chưa có mô tả.'}</p>
            <p className="mt-4 text-xs text-[#aeb9b3]">Chủ dự án: <span className="text-[#e3e2da]">{selected.owner.displayName}</span></p>
          </div>
          {canManage && (
            <label className="self-start text-xs font-medium text-[#aeb9b3]">Phạm vi truy cập
              <select className={`${inputClass} mt-2`} value={selected.visibility} onChange={(event) => updateVisibility(event.target.value)}>
                <option value="PRIVATE">Riêng tư</option><option value="TEAM">Nội bộ nhóm</option><option value="PUBLIC">Công khai</option>
              </select>
            </label>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Thống kê dự án">
          {[
            ['Tiến độ dịch', `${selected.progressPercent || 0}%`, `${selected.completedSegments}/${selected.totalSegments} đoạn`],
            ['Chương', selected.totalChapters, `${selected.chapters.filter((item) => ['REVIEWED', 'PUBLISHED'].includes(item.status)).length} đã duyệt`],
            ['Thành viên', selected.memberCount, 'Tính cả chủ dự án'],
            ['Cảnh báo QA', activeIssues, activeIssues ? 'Cần xử lý trước khi duyệt' : 'Không có cảnh báo mở'],
          ].map(([label, value, note]) => (
            <article key={label} className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5">
              <p className="text-xs text-[#aeb9b3]">{label}</p><p className="mt-3 text-3xl font-medium tabular-nums text-[#e3e2da]">{value}</p><p className="mt-2 text-xs text-[#aeb9b3]">{note}</p>
            </article>
          ))}
        </section>

        <div className={`grid gap-6 ${selected.members ? 'xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]' : ''}`}>
          <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
            <div className="flex items-end justify-between gap-4"><div><p className="text-xs text-[#9fc7b8]">Luồng công việc</p><h2 className="mt-1 text-xl font-medium">Chương đang thực hiện</h2></div><span className="text-xs text-[#aeb9b3]">{selected.chapters.length} chương hiển thị</span></div>
            <div className="mt-5 space-y-2">
              {selected.chapters.length === 0 && <p className="rounded-xl border border-dashed border-[#3a4943] py-12 text-center text-sm text-[#aeb9b3]">Chưa có chương phù hợp để hiển thị.</p>}
              {selected.chapters.map((chapter) => (
                <article key={chapter.id} className="flex flex-col gap-4 rounded-xl border border-[#3a4943] bg-[#18201d] p-4 sm:flex-row sm:items-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#3a4943] text-xs text-[#9fc7b8]">#{chapter.chapterNumber}</span>
                  <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-medium text-[#e3e2da]">{chapter.title}</h3><p className="mt-1 text-xs text-[#aeb9b3]">{CHAPTER_LABELS[chapter.status] || chapter.status} · {chapter.progressPercent}% · {chapter.openQaIssues} cảnh báo</p></div>
                  {canOpenEditor && <button type="button" onClick={() => onOpenEditor(chapter.id)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#9fc7b8] px-3.5 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd]"><BookOpen className="h-3.5 w-3.5" /> Mở biên tập</button>}
                </article>
              ))}
            </div>
          </section>

          {selected.members && <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
            <div className="flex items-center justify-between"><div><p className="text-xs text-[#9fc7b8]">Phân quyền</p><h2 className="mt-1 text-xl font-medium">Nhóm dự án</h2></div><UsersRound className="h-5 w-5 text-[#aeb9b3]" /></div>
            {canManage && <form onSubmit={addMember} className="mt-5 space-y-3 rounded-xl border border-[#3a4943] bg-[#18201d] p-4">
              <label className="block text-xs text-[#aeb9b3]">Email tài khoản<input className={`${inputClass} mt-1.5`} type="email" required value={memberForm.email} onChange={(event) => setMemberForm({ ...memberForm, email: event.target.value })} placeholder="banbe@example.com" /></label>
              <div className="grid grid-cols-[1fr_auto] gap-2"><select className={inputClass} value={memberForm.role} onChange={(event) => setMemberForm({ ...memberForm, role: event.target.value })}><option value="EDITOR">Dịch giả</option><option value="REVIEWER">Biên tập viên</option><option value="VIEWER">Theo dõi</option></select><button disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d]"><UserPlus className="h-4 w-4" /> Thêm</button></div>
            </form>}
            <div className="mt-4 space-y-2">{selected.members.map((member) => <article key={member.id} className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3.5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.user.displayName}</p>{member.user.email && <p className="truncate text-xs text-[#aeb9b3]">{member.user.email}</p>}</div>{member.role === 'OWNER' && <ShieldCheck className="h-4 w-4 text-[#9fc7b8]" />}</div>{canManage && member.role !== 'OWNER' ? <div className="mt-3 flex gap-2"><select className="min-h-9 flex-1 rounded-lg border border-[#3a4943] bg-[#212b27] px-2 text-xs" value={member.role} onChange={(event) => changeRole(member.id, event.target.value)}><option value="EDITOR">Dịch giả</option><option value="REVIEWER">Biên tập viên</option><option value="VIEWER">Theo dõi</option></select><button type="button" aria-label="Xóa thành viên" onClick={() => removeMember(member)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/25 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button></div> : <p className="mt-2 text-xs text-[#9fc7b8]">{ROLE_LABELS[member.role]}</p>}</article>)}</div>
          </section>}
        </div>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap py-8">
      <div className="space-y-7">
      <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 sm:p-8">
        <div className="flex max-w-3xl items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#9fc7b8] text-[#18201d]"><UsersRound className="h-5 w-5" /></span><div><p className="text-xs text-[#9fc7b8]">Không gian chung</p><h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">Dashboard cộng tác dịch truyện</h1><p className="mt-3 text-sm leading-6 text-[#aeb9b3]">Theo dõi tiến độ, mở chương được phân công và phối hợp dịch — không còn giới hạn trong dự án cá nhân.</p></div></div>
      </section>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><div className="relative"><Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#aeb9b3]" /><input className={`${inputClass} pl-10`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên truyện, tác giả hoặc chủ dự án..." /></div><select className={inputClass} value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="">Tất cả phạm vi</option><option value="PRIVATE">Riêng tư</option><option value="TEAM">Nội bộ nhóm</option><option value="PUBLIC">Công khai</option></select></div>
      {loading ? <div className="flex justify-center py-24"><LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" /></div> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{filtered.map((project) => <article key={project.id} className="group flex flex-col rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 transition-colors hover:border-[#9fc7b8]/45"><div className="flex items-start justify-between gap-4"><span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a4943] px-2.5 py-1.5 text-xs text-[#aeb9b3]"><VisibilityIcon value={project.visibility} className="h-3.5 w-3.5" />{VISIBILITY_LABELS[project.visibility]}</span><span className="text-xs font-medium text-[#9fc7b8]">{ROLE_LABELS[project.accessRole]}</span></div><h2 className="mt-5 text-xl font-medium text-[#e3e2da]">{project.title}</h2><p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#aeb9b3]">{project.description || 'Dự án chưa có mô tả.'}</p><div className="mt-5 grid grid-cols-3 gap-2 text-center"><div className="rounded-lg bg-[#18201d] py-2"><strong className="block text-sm font-medium">{project.progressPercent}%</strong><span className="text-[11px] text-[#aeb9b3]">tiến độ</span></div><div className="rounded-lg bg-[#18201d] py-2"><strong className="block text-sm font-medium">{project.totalChapters}</strong><span className="text-[11px] text-[#aeb9b3]">chương</span></div><div className="rounded-lg bg-[#18201d] py-2"><strong className="block text-sm font-medium">{project.memberCount}</strong><span className="text-[11px] text-[#aeb9b3]">thành viên</span></div></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#34423d]"><div className="h-full rounded-full bg-[#9fc7b8]" style={{ width: `${project.progressPercent || 0}%` }} /></div><button type="button" onClick={() => openProject(project.id)} className="mt-5 inline-flex min-h-11 items-center justify-between rounded-xl border border-[#3a4943] bg-[#18201d] px-4 text-sm font-medium text-[#e3e2da] hover:border-[#9fc7b8]/40"><span>Xem dự án</span><ChevronRight className="h-4 w-4 text-[#9fc7b8]" /></button></article>)}</div>}
      {!loading && filtered.length === 0 && <div className="rounded-2xl border border-dashed border-[#3a4943] py-20 text-center"><Eye className="mx-auto h-8 w-8 text-[#aeb9b3]" /><h2 className="mt-4 text-lg font-medium">Chưa có dự án phù hợp</h2><p className="mt-1 text-sm text-[#aeb9b3]">Dự án riêng tư chỉ xuất hiện khi bạn là thành viên.</p></div>}
      </div>
    </main>
  );
}
