import React from 'react';
import {
  ArrowLeft, BookOpen, Globe2, LockKeyhole, ShieldCheck, Trash2, UserPlus, UsersRound,
} from 'lucide-react';
import {
  CHAPTER_STATUS_LABELS,
  ROLE_LABELS,
  TRANSLATION_PHASE_META,
  UI_INPUT_CLASS,
  VISIBILITY_LABELS,
} from '../../config/constants';

export function VisibilityIcon({ value, className = 'h-4 w-4' }) {
  if (value === 'PUBLIC') return <Globe2 className={className} />;
  if (value === 'TEAM') return <UsersRound className={className} />;
  return <LockKeyhole className={className} />;
}

export default function ProjectDetailView({
  selected,
  memberForm,
  saving,
  onBack,
  onVisibilityChange,
  onOpenEditor,
  onMemberFormChange,
  onAddMember,
  onChangeRole,
  onRemoveMember,
}) {
  const canManage = selected.accessRole === 'OWNER';
  const canOpenEditor = ['OWNER', 'EDITOR', 'REVIEWER', 'VIEWER'].includes(selected.accessRole);
  const activeIssues = selected.chapters.reduce((sum, chapter) => sum + chapter.openQaIssues, 0);

  return (
    <main className="wrap py-8">
      <div className="space-y-7">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#3a4943] px-3.5 text-sm text-[#aeb9b3] hover:text-[#e3e2da]"
        >
          <ArrowLeft className="h-4 w-4" /> Tất cả dự án
        </button>

        <section className="grid gap-6 rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#9fc7b8]/30 bg-[#18201d] px-2.5 py-1.5 text-[#9fc7b8]">
                <ShieldCheck className="h-3.5 w-3.5" /> {ROLE_LABELS[selected.accessRole]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a4943] px-2.5 py-1.5 text-[#aeb9b3]">
                <VisibilityIcon value={selected.visibility} className="h-3.5 w-3.5" /> {VISIBILITY_LABELS[selected.visibility]}
              </span>
            </div>
            <h1 className="mt-4 text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-4xl">{selected.title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#aeb9b3]">{selected.description || 'Dự án chưa có mô tả.'}</p>
            <p className="mt-4 text-xs text-[#aeb9b3]">
              Chủ dự án: <span className="text-[#e3e2da]">{selected.owner.displayName}</span>
            </p>
          </div>
          {canManage && (
            <label className="self-start text-xs font-medium text-[#aeb9b3]">
              Phạm vi truy cập
              <select
                className={`${UI_INPUT_CLASS} mt-2`}
                value={selected.visibility}
                onChange={(event) => onVisibilityChange(event.target.value)}
              >
                <option value="PRIVATE">Riêng tư</option>
                <option value="TEAM">Nội bộ nhóm</option>
                <option value="PUBLIC">Công khai</option>
              </select>
            </label>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Thống kê dự án">
          {[
            ['Tiến độ dịch', `${selected.progressPercent || 0}%`, `${TRANSLATION_PHASE_META[selected.translationPhase]?.label || 'Đang thực hiện'} · ${selected.translatedChapters ?? 0}/${selected.totalChapters} chương đã dịch`],
            ['Chương', selected.totalChapters, `${selected.chapters.filter((item) => ['REVIEWED', 'PUBLISHED'].includes(item.status)).length} đã duyệt`],
            ['Thành viên', selected.memberCount, 'Tính cả chủ dự án'],
            ['Cảnh báo QA', activeIssues, activeIssues ? 'Cần xử lý trước khi duyệt' : 'Không có cảnh báo mở'],
          ].map(([label, value, note]) => (
            <article key={label} className="nv-glass-card rounded-3xl p-5">
              <p className="text-xs text-[#aeb9b3]">{label}</p>
              <p className="mt-3 text-3xl font-medium tabular-nums text-[#e3e2da]">{value}</p>
              <p className="mt-2 text-xs text-[#aeb9b3]">{note}</p>
            </article>
          ))}
        </section>

        <div className={`grid gap-6 ${selected.members ? 'xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]' : ''}`}>
          <section className="nv-glass-panel rounded-3xl p-5 sm:p-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs text-[#9fc7b8]">Luồng công việc</p>
                <h2 className="mt-1 text-xl font-medium">Chương đang thực hiện</h2>
              </div>
              <span className="text-xs text-[#aeb9b3]">{selected.chapters.length} chương hiển thị</span>
            </div>
            <div className="mt-5 space-y-2">
              {selected.chapters.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#3a4943] py-12 text-center text-sm text-[#aeb9b3]">
                  Chưa có chương phù hợp để hiển thị.
                </p>
              )}
              {selected.chapters.map((chapter) => (
                <article key={chapter.id} className="flex flex-col gap-4 rounded-xl border border-[#3a4943] bg-[#18201d] p-4 sm:flex-row sm:items-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#3a4943] text-xs text-[#9fc7b8]">
                    #{chapter.chapterNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-medium text-[#e3e2da]">{chapter.title}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#aeb9b3]">
                      {chapter.status === 'TRANSLATING' && <span className="nv-live-dot" aria-hidden="true" />}
                      {CHAPTER_STATUS_LABELS[chapter.status] || chapter.status} · {chapter.completedSegments}/{chapter.totalSegments} đoạn ({chapter.progressPercent}%) · {chapter.openQaIssues} cảnh báo
                    </p>
                  </div>
                  {canOpenEditor && (
                    <button
                      type="button"
                      onClick={() => onOpenEditor(chapter.id)}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#9fc7b8] px-3.5 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd]"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Mở biên tập
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>

          {selected.members && (
            <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#9fc7b8]">Phân quyền</p>
                  <h2 className="mt-1 text-xl font-medium">Nhóm dự án</h2>
                </div>
                <UsersRound className="h-5 w-5 text-[#aeb9b3]" />
              </div>
              {canManage && (
                <form onSubmit={onAddMember} className="mt-5 space-y-3 rounded-xl border border-[#3a4943] bg-[#18201d] p-4">
                  <label className="block text-xs text-[#aeb9b3]">
                    Email tài khoản
                    <input
                      className={`${UI_INPUT_CLASS} mt-1.5`}
                      type="email"
                      required
                      value={memberForm.email}
                      onChange={(event) => onMemberFormChange({ ...memberForm, email: event.target.value })}
                      placeholder="banbe@example.com"
                    />
                  </label>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <select
                      className={UI_INPUT_CLASS}
                      value={memberForm.role}
                      onChange={(event) => onMemberFormChange({ ...memberForm, role: event.target.value })}
                    >
                      <option value="EDITOR">Dịch giả</option>
                      <option value="REVIEWER">Biên tập viên</option>
                      <option value="VIEWER">Theo dõi</option>
                    </select>
                    <button
                      disabled={saving}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d]"
                    >
                      <UserPlus className="h-4 w-4" /> Thêm
                    </button>
                  </div>
                </form>
              )}
              <div className="mt-4 space-y-2">
                {selected.members.map((member) => (
                  <article key={member.id} className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{member.user.displayName}</p>
                        {member.user.email && <p className="truncate text-xs text-[#aeb9b3]">{member.user.email}</p>}
                      </div>
                      {member.role === 'OWNER' && <ShieldCheck className="h-4 w-4 text-[#9fc7b8]" />}
                    </div>
                    {canManage && member.role !== 'OWNER' ? (
                      <div className="mt-3 flex gap-2">
                        <select
                          className="min-h-9 flex-1 rounded-lg border border-[#3a4943] bg-[#212b27] px-2 text-xs"
                          value={member.role}
                          onChange={(event) => onChangeRole(member.id, event.target.value)}
                        >
                          <option value="EDITOR">Dịch giả</option>
                          <option value="REVIEWER">Biên tập viên</option>
                          <option value="VIEWER">Theo dõi</option>
                        </select>
                        <button
                          type="button"
                          aria-label="Xóa thành viên"
                          onClick={() => onRemoveMember(member)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/25 text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#9fc7b8]">{ROLE_LABELS[member.role]}</p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

