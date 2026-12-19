import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Eye, LoaderCircle, Search, UsersRound } from 'lucide-react';
import { projectApi } from '../../api/project.api';
import { ROLE_LABELS, UI_INPUT_CLASS, VISIBILITY_LABELS } from '../../config/constants';
import ProjectDetailView, { VisibilityIcon } from './ProjectDetailView';
import TranslationProgress from '../../components/TranslationProgress';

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
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (memberId, role) => {
    try {
      await projectApi.updateMember(selected.id, memberId, role);
      onNotify('Đã cập nhật vai trò');
      await refreshSelected();
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể cập nhật vai trò', 'error');
    }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`Xóa ${member.user.displayName} khỏi dự án?`)) return;
    try {
      await projectApi.removeMember(selected.id, member.id);
      onNotify('Đã xóa thành viên khỏi dự án');
      await refreshSelected();
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể xóa thành viên', 'error');
    }
  };

  const updateVisibility = async (value) => {
    try {
      await projectApi.updateSettings(selected.id, value);
      onNotify('Đã cập nhật phạm vi dự án');
      await refreshSelected();
    } catch (error) {
      onNotify(error.response?.data?.message || 'Không thể đổi phạm vi dự án', 'error');
    }
  };

  if (detailLoading) {
    return (
      <main className="wrap py-24 flex justify-center">
        <LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" />
      </main>
    );
  }

  if (selected) {
    return (
      <ProjectDetailView
        selected={selected}
        memberForm={memberForm}
        saving={saving}
        onBack={() => setSelected(null)}
        onVisibilityChange={updateVisibility}
        onOpenEditor={onOpenEditor}
        onMemberFormChange={setMemberForm}
        onAddMember={addMember}
        onChangeRole={changeRole}
        onRemoveMember={removeMember}
      />
    );
  }

  return (
    <main className="wrap py-8">
      <div className="space-y-7">
        <section className="rounded-2xl border border-[#3a4943] bg-[#212b27] p-6 sm:p-8">
          <div className="flex max-w-3xl items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#9fc7b8] text-[#18201d]">
              <UsersRound className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-[#9fc7b8]">Không gian chung</p>
              <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">Dashboard cộng tác dịch truyện</h1>
              <p className="mt-3 text-sm leading-6 text-[#aeb9b3]">
                Theo dõi tiến độ, mở chương được phân công và phối hợp dịch — không còn giới hạn trong dự án cá nhân.
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#aeb9b3]" />
            <input
              className={`${UI_INPUT_CLASS} pl-10`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên truyện, tác giả hoặc chủ dự án..."
            />
          </div>
          <select className={UI_INPUT_CLASS} value={visibility} onChange={(event) => setVisibility(event.target.value)}>
            <option value="">Tất cả phạm vi</option>
            <option value="PRIVATE">Riêng tư</option>
            <option value="TEAM">Nội bộ nhóm</option>
            <option value="PUBLIC">Công khai</option>
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-24">
            <LoaderCircle className="h-7 w-7 animate-spin text-[#9fc7b8]" />
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((project) => (
              <article key={project.id} className="nv-glass-card group flex flex-col rounded-3xl p-5">
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a4943] px-2.5 py-1.5 text-xs text-[#aeb9b3]">
                    <VisibilityIcon value={project.visibility} className="h-3.5 w-3.5" />
                    {VISIBILITY_LABELS[project.visibility]}
                  </span>
                  <span className="text-xs font-medium text-[#9fc7b8]">{ROLE_LABELS[project.accessRole]}</span>
                </div>
                <h2 className="mt-5 text-xl font-medium text-[#e3e2da]">{project.title}</h2>
                <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#aeb9b3]">{project.description || 'Dự án chưa có mô tả.'}</p>
                <TranslationProgress item={project} className="mt-4" />
                <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-lg bg-[#18201d] py-2">
                    <strong className="block text-sm font-medium">{project.totalChapters}</strong>
                    <span className="text-[11px] text-[#aeb9b3]">chương</span>
                  </div>
                  <div className="rounded-lg bg-[#18201d] py-2">
                    <strong className="block text-sm font-medium">{project.memberCount}</strong>
                    <span className="text-[11px] text-[#aeb9b3]">thành viên</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openProject(project.id)}
                  className="mt-5 inline-flex min-h-11 items-center justify-between rounded-xl border border-[#3a4943] bg-[#18201d] px-4 text-sm font-medium text-[#e3e2da] hover:border-[#9fc7b8]/40"
                >
                  <span>Xem dự án</span>
                  <ChevronRight className="h-4 w-4 text-[#9fc7b8]" />
                </button>
              </article>
            ))}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#3a4943] py-20 text-center">
            <Eye className="mx-auto h-8 w-8 text-[#aeb9b3]" />
            <h2 className="mt-4 text-lg font-medium">Chưa có dự án phù hợp</h2>
            <p className="mt-1 text-sm text-[#aeb9b3]">Dự án riêng tư chỉ xuất hiện khi bạn là thành viên.</p>
          </div>
        )}
      </div>
    </main>
  );
}

