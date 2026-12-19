import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Edit3,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import { novelApi } from '../../api/novel.api';
import { chapterApi } from '../../api/chapter.api';
import { CHAPTER_STATUS_LABELS, NOVEL_STATUS_LABELS } from '../../config/constants';
import './admin.css';

const NAV_ITEMS = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'users', label: 'Tài khoản', icon: Users },
  { id: 'authors', label: 'Tác giả / Chủ dự án', icon: UserCheck },
  { id: 'works', label: 'Tác phẩm & Kiểm duyệt', icon: BookOpen },
  { id: 'logs', label: 'Lịch sử xử lý', icon: ClipboardList },
];

const ACTION_META = {
  LOCK_USER: {
    label: 'Khóa tài khoản',
    badgeClass: 'border-rose-400/35 bg-rose-500/15 text-rose-200',
  },
  UNLOCK_USER: {
    label: 'Mở khóa tài khoản',
    badgeClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  },
  SUSPEND_NOVEL: {
    label: 'Đình chỉ tác phẩm',
    badgeClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  },
  RESTORE_NOVEL: {
    label: 'Khôi phục tác phẩm',
    badgeClass: 'border-teal-400/35 bg-teal-500/15 text-teal-200',
  },
};

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildEmailDeliveryHint(notification) {
  if (!notification) return '';
  if (notification.deliveryMode === 'skipped') return ' (không gửi email)';
  if (notification.delivered && notification.deliveryMode === 'smtp') return ' · Đã gửi Gmail thông báo.';
  if (notification.delivered && notification.deliveryMode === 'console-fallback') {
    return ' · Đã ghi nhật ký email (chế độ dev chưa bật SMTP).';
  }
  return ' · Lưu ý: không gửi được Gmail (kiểm tra cấu hình SMTP).';
}

export default function AdminDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [logTargetFilter, setLogTargetFilter] = useState('');
  const [owner, setOwner] = useState(null);
  const [selectedWork, setSelectedWork] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [editWork, setEditWork] = useState(null);
  const [moderationModal, setModerationModal] = useState(null);
  const [moderationReason, setModerationReason] = useState('');
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const errorText = (error) =>
    error?.response?.data?.message || 'Không thể thực hiện thao tác. Vui lòng thử lại.';

  const fetchTabData = useCallback(async () => {
    const summaryPromise = dashboardApi.getAdmin();
    let listPromise = Promise.resolve(null);

    if (tab === 'works') {
      listPromise = novelApi.getNovels({
        page,
        limit: 15,
        q: query || undefined,
        uploaderId: owner?.id || undefined,
      });
    } else if (tab === 'users' || tab === 'authors') {
      listPromise = adminApi.getUsers({
        page,
        limit: 15,
        q: query || undefined,
        ...(tab === 'authors' ? { kind: 'authors' } : {}),
      });
    } else if (tab === 'logs') {
      listPromise = adminApi.getModerationLogs({
        page,
        limit: 15,
        q: query || undefined,
        targetType: logTargetFilter || undefined,
      });
    }

    return Promise.all([summaryPromise, listPromise]);
  }, [tab, page, query, owner, logTargetFilter]);

  useEffect(() => {
    let active = true;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    fetchTabData()
      .then(([summary, list]) => {
        if (!active) return;
        setStats(summary.data.data);
        setRows(list?.data?.data || []);
        setPagination(list?.data?.pagination || { total: 0, totalPages: 0 });
      })
      .catch((error) => {
        if (active) setNotice({ type: 'error', text: errorText(error) });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchTabData]);

  const refresh = async () => {
    const [summary, list] = await fetchTabData();
    setStats(summary.data.data);
    if (list) {
      setRows(list.data.data || []);
      setPagination(list.data.pagination || { total: 0, totalPages: 0 });
    }
  };

  const navigate = (nextTab, nextOwner = null) => {
    setTab(nextTab);
    setOwner(nextOwner);
    setPage(1);
    setQuery('');
    setSearch('');
    setLogTargetFilter('');
    setSelectedWork(null);
    setEditWork(null);
    setModerationModal(null);
    setNotice(null);
  };

  const runAction = async (fn, buildSuccess) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await fn();
      await refresh();
      const text = typeof buildSuccess === 'function' ? buildSuccess(result) : buildSuccess;
      setNotice({ type: 'success', text });
      return true;
    } catch (error) {
      setNotice({ type: 'error', text: errorText(error) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openModerationModal = (config) => {
    setModerationModal(config);
    setModerationReason(config.defaultReason || '');
    setNotifyEmail(true);
    setNotice(null);
  };

  const submitModerationModal = async (event) => {
    event.preventDefault();
    if (!moderationModal) return;

    const cleanedReason = moderationReason.trim();
    if (moderationModal.requireReason && cleanedReason.length < 5) {
      setNotice({ type: 'error', text: 'Vui lòng nhập lý do tối thiểu 5 ký tự để lưu lịch sử kiểm duyệt.' });
      return;
    }

    if (moderationModal.kind === 'user-lock') {
      const ok = await runAction(
        () =>
          adminApi.setUserLocked(moderationModal.target.id, moderationModal.nextState, {
            reason: cleanedReason || undefined,
            notifyEmail,
          }),
        (res) =>
          `${moderationModal.nextState ? 'Đã khóa' : 'Đã mở khóa'} tài khoản ${moderationModal.target.email}.${buildEmailDeliveryHint(res?.data?.notification)}`
      );
      if (ok) setModerationModal(null);
      return;
    }

    if (moderationModal.kind === 'novel-suspend') {
      const ok = await runAction(
        () =>
          adminApi.setNovelSuspension(moderationModal.target.id, moderationModal.nextState, {
            reason: cleanedReason,
            notifyEmail,
          }),
        (res) =>
          `${moderationModal.nextState ? 'Đã đình chỉ' : 'Đã khôi phục'} tác phẩm “${moderationModal.target.title}”.${buildEmailDeliveryHint(res?.data?.notification)}`
      );
      if (ok) {
        setModerationModal(null);
        setSelectedWork(null);
      }
    }
  };

  const openChaptersModal = async (novel) => {
    setBusy(true);
    setNotice(null);
    try {
      const response = await chapterApi.getChapters(novel.id);
      setChapters(response.data.data || []);
      setSelectedWork(novel);
    } catch (error) {
      setNotice({ type: 'error', text: errorText(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleChapterPublication = (chapter) => {
    const action = chapter.status === 'PUBLISHED' ? 'unpublish' : 'publish';
    const label = action === 'publish' ? 'Xuất bản' : 'Gỡ xuất bản';
    if (!window.confirm(`${label} chương “${chapter.title}”?`)) return;

    runAction(async () => {
      await chapterApi.setPublication(chapter.id, action);
      const response = await chapterApi.getChapters(selectedWork.id);
      setChapters(response.data.data || []);
    }, `Đã ${label.toLowerCase()} chương #${chapter.chapterNumber}.`);
  };

  const handleSaveWorkEdit = async (event) => {
    event.preventDefault();
    if (!editWork) return;
    if (!editWork.title.trim()) {
      setNotice({ type: 'error', text: 'Tên tác phẩm không được để trống.' });
      return;
    }
    const ok = await runAction(
      () =>
        novelApi.updateNovel(editWork.id, {
          title: editWork.title.trim(),
          author: editWork.author,
          description: editWork.description,
          status: editWork.status,
        }),
      'Đã lưu thay đổi thông tin tác phẩm.'
    );
    if (ok) {
      setEditWork(null);
      setSelectedWork(null);
    }
  };

  const kpiCards = [
    { label: 'Tổng tài khoản', value: stats?.totalUsers, tone: 'text-[#e3e2da]', sub: 'Toàn hệ thống' },
    { label: 'Tài khoản đang khóa', value: stats?.lockedUsers, tone: 'text-rose-200', sub: 'Đã thu hồi phiên' },
    { label: 'Chủ dự án (Tác giả)', value: stats?.totalAuthors, tone: 'text-[#9fc7b8]', sub: 'USER sở hữu tác phẩm' },
    { label: 'Tổng tác phẩm', value: stats?.totalNovels, tone: 'text-[#e3e2da]', sub: `${stats?.totalChapters ?? 0} chương` },
    { label: 'Đang đình chỉ', value: stats?.suspendedNovels, tone: 'text-amber-200', sub: 'Ẩn khỏi trang đọc' },
    { label: 'Chương xuất bản', value: stats?.publishedChapters, tone: 'text-emerald-200', sub: 'Đang hiển thị công khai' },
  ];

  const tabTitle = {
    overview: 'Trung tâm Quản trị Hệ thống',
    users: 'Quản lý Tài khoản Người dùng',
    authors: 'Quản lý Tác giả / Chủ dự án',
    works: 'Kiểm duyệt & Quản lý Tác phẩm',
    logs: 'Lịch sử Kiểm duyệt & Thông báo Gmail',
  }[tab];

  return (
    <div className="nv-admin-shell">
      <header className="sticky top-0 z-30 border-b border-[#9fc7b8]/20 bg-[#141c19]/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#9fc7b8]/35 bg-[#9fc7b8]/15 text-[#9fc7b8] shadow-inner">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <strong className="text-base font-semibold tracking-tight text-[#e3e2da]">NovelVerse AI</strong>
                <span className="rounded-full border border-[#9fc7b8]/35 bg-[#9fc7b8]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#cbe5da]">
                  Admin Portal
                </span>
              </div>
              <p className="text-xs text-[#9fb0a8]">Điều hành người dùng, tác giả và kiểm duyệt xuất bản</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => refresh().catch(() => {})}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3.5 text-xs font-medium text-[#d7e3dd] hover:border-[#9fc7b8]/45 hover:bg-white/10 disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            <div className="hidden rounded-xl border border-[#9fc7b8]/20 bg-white/5 px-3.5 py-1.5 text-right sm:block">
              <div className="text-xs font-medium text-[#e3e2da]">{user.displayName}</div>
              <div className="text-[11px] text-[#9fb0a8]">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 text-xs font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1520px] grid-cols-1 gap-6 px-5 py-6 sm:px-7 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="nv-glass-panel h-fit rounded-3xl p-3.5 lg:sticky lg:top-24">
          <div className="mb-2 px-3 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8fa49b]">
            Điều hướng quản trị
          </div>
          <nav className="flex gap-1.5 overflow-x-auto lg:flex-col" aria-label="Quản trị hệ thống">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={busy}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
                    isActive
                      ? 'nv-glass-pill-active'
                      : 'text-[#c2d0c9] hover:bg-white/[0.07] hover:text-[#f0efe8]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 hidden rounded-2xl border border-[#9fc7b8]/20 bg-[#121a17]/60 p-3.5 text-xs leading-relaxed text-[#a8b8b0] lg:block">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#cbe5da]">
              <Mail className="h-3.5 w-3.5 text-[#9fc7b8]" />
              Thông báo qua Gmail
            </div>
            Mọi quyết định khóa tài khoản hoặc đình chỉ tác phẩm đều được ghi vào nhật ký kiểm duyệt và có thể gửi email tự động kèm lý do.
          </div>
        </aside>

        <main className="min-w-0 space-y-6">
          <div className="nv-glass-panel rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#f1f0e9]">{tabTitle}</h1>
                <p className="mt-1 text-sm text-[#a6b7af]">
                  {tab === 'overview' && 'Theo dõi toàn cảnh tài khoản, chủ dự án, tác phẩm và nhật ký kiểm duyệt theo thời gian thực.'}
                  {tab === 'users' && 'Quản lý danh sách người dùng, khóa/mở khóa tài khoản và gửi thông báo qua Gmail.'}
                  {tab === 'authors' && 'Danh sách tài khoản USER sở hữu ít nhất 1 dự án (OWNER). Tên tác giả nguyên tác được lưu riêng trên từng tác phẩm.'}
                  {tab === 'works' && 'Kiểm duyệt hiển thị công khai, đình chỉ tác phẩm vi phạm kèm lý do, quản lý xuất bản từng chương.'}
                  {tab === 'logs' && 'Toàn bộ lịch sử xử lý của quản trị viên kèm trạng thái gửi email thông báo tới chủ sở hữu.'}
                </p>
              </div>
              {owner && tab === 'works' && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#9fc7b8]/30 bg-[#9fc7b8]/10 px-3.5 py-2 text-xs text-[#d7ece3]">
                  <span>
                    Đang lọc theo chủ dự án: <strong>{owner.displayName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('works')}
                    className="rounded-lg border border-[#9fc7b8]/35 px-2 py-0.5 text-[11px] hover:bg-[#9fc7b8]/20"
                  >
                    Xem tất cả
                  </button>
                </div>
              )}
            </div>

            {notice && (
              <div
                role="status"
                className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
                  notice.type === 'error'
                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-100'
                    : 'border-[#9fc7b8]/40 bg-[#9fc7b8]/15 text-[#e4f3ec]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {notice.type === 'error' ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9fc7b8]" />
                  )}
                  <span>{notice.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="rounded-lg p-1 text-current/70 hover:bg-white/10 hover:text-current"
                  aria-label="Đóng thông báo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {kpiCards.map((card) => (
                  <article key={card.label} className="nv-glass-card rounded-3xl p-5">
                    <div className="text-xs font-medium uppercase tracking-wider text-[#9db0a7]">{card.label}</div>
                    <div className={`mt-3 text-3xl font-semibold tracking-tight ${card.tone}`}>
                      {card.value ?? '…'}
                    </div>
                    <div className="mt-1.5 text-xs text-[#8ea299]">{card.sub}</div>
                  </article>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="nv-glass-panel rounded-3xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-[#eef0ea]">Kiểm duyệt gần đây</h2>
                    <button
                      type="button"
                      onClick={() => navigate('logs')}
                      className="text-xs font-medium text-[#9fc7b8] hover:underline"
                    >
                      Xem toàn bộ nhật ký →
                    </button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {(stats?.recentModerationLogs || []).length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#9fc7b8]/25 bg-black/15 p-5 text-sm text-[#98aba2]">
                        Chưa có bản ghi kiểm duyệt nào. Khi quản trị viên khóa tài khoản hoặc đình chỉ tác phẩm, lịch sử sẽ xuất hiện tại đây.
                      </div>
                    ) : (
                      stats.recentModerationLogs.map((log) => {
                        const meta = ACTION_META[log.action] || {
                          label: log.action,
                          badgeClass: 'border-white/20 bg-white/10 text-white',
                        };
                        return (
                          <div
                            key={log.id}
                            className="rounded-2xl border border-[#9fc7b8]/15 bg-[#121a17]/60 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                                {meta.label}
                              </span>
                              <span className="text-[11px] text-[#8fa299]">{formatDateTime(log.createdAt)}</span>
                            </div>
                            <div className="mt-2 text-sm font-medium text-[#ecebe4]">{log.targetLabel}</div>
                            <p className="mt-1 text-xs text-[#a9bab2]">{log.reason}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                <section className="nv-glass-panel rounded-3xl p-6">
                  <h2 className="text-base font-semibold text-[#eef0ea]">Tác vụ điều hành nhanh</h2>
                  <p className="mt-1.5 text-sm text-[#a6b7af]">
                    Truy cập nhanh từng phân hệ quản trị để xử lý báo cáo vi phạm, rà soát chủ dự án hoặc kiểm tra tiến độ xuất bản.
                  </p>
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => navigate('works')}
                      className="nv-glass-card flex items-center gap-3 rounded-2xl p-4 text-left"
                    >
                      <ShieldAlert className="h-5 w-5 text-amber-300" />
                      <div>
                        <div className="text-sm font-semibold text-[#eef0ea]">Kiểm duyệt tác phẩm</div>
                        <div className="text-xs text-[#9cb0a7]">Đình chỉ, khôi phục & xuất bản</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('authors')}
                      className="nv-glass-card flex items-center gap-3 rounded-2xl p-4 text-left"
                    >
                      <UserCheck className="h-5 w-5 text-[#9fc7b8]" />
                      <div>
                        <div className="text-sm font-semibold text-[#eef0ea]">Tác giả / Chủ dự án</div>
                        <div className="text-xs text-[#9cb0a7]">Xem danh sách tác phẩm sở hữu</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('users')}
                      className="nv-glass-card flex items-center gap-3 rounded-2xl p-4 text-left"
                    >
                      <Users className="h-5 w-5 text-sky-300" />
                      <div>
                        <div className="text-sm font-semibold text-[#eef0ea]">Quản lý tài khoản</div>
                        <div className="text-xs text-[#9cb0a7]">Khóa/mở khóa kèm Gmail</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('logs')}
                      className="nv-glass-card flex items-center gap-3 rounded-2xl p-4 text-left"
                    >
                      <ClipboardList className="h-5 w-5 text-emerald-300" />
                      <div>
                        <div className="text-sm font-semibold text-[#eef0ea]">Lịch sử xử lý</div>
                        <div className="text-xs text-[#9cb0a7]">Tra cứu lý do & trạng thái email</div>
                      </div>
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}

          {tab !== 'overview' && (
            <section className="nv-glass-panel rounded-3xl p-5 sm:p-6">
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  setPage(1);
                  setQuery(search.trim());
                }}
              >
                <div className="min-w-[220px] flex-1">
                  <label htmlFor="admin-search" className="mb-1.5 block text-xs font-medium text-[#a9bab2]">
                    {tab === 'works'
                      ? 'Tìm theo tên tác phẩm, tên gốc hoặc tác giả nguyên tác'
                      : tab === 'logs'
                        ? 'Tìm theo đối tượng, lý do xử lý hoặc email nhận thông báo'
                        : 'Tìm theo tên hiển thị hoặc địa chỉ email'}
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8ca198]" />
                    <input
                      id="admin-search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Nhập từ khóa cần lọc..."
                      className="nv-glass-input w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm text-[#f0efe8] placeholder:text-[#7f938a]"
                    />
                  </div>
                </div>

                {tab === 'logs' && (
                  <div>
                    <label htmlFor="log-target-filter" className="mb-1.5 block text-xs font-medium text-[#a9bab2]">
                      Phân loại đối tượng
                    </label>
                    <select
                      id="log-target-filter"
                      value={logTargetFilter}
                      onChange={(event) => {
                        setPage(1);
                        setLogTargetFilter(event.target.value);
                      }}
                      className="nv-glass-input rounded-xl px-3.5 py-2.5 text-sm text-[#f0efe8]"
                    >
                      <option value="">Tất cả đối tượng</option>
                      <option value="NOVEL">Tác phẩm</option>
                      <option value="USER">Tài khoản</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  className="nv-glass-pill-active inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-medium"
                >
                  <Search className="h-4 w-4" />
                  Tìm kiếm
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between text-xs text-[#9cb0a7]">
                <span>{loading ? 'Đang tải dữ liệu...' : `${pagination.total} bản ghi phù hợp`}</span>
                <span>
                  Trang {page} / {Math.max(1, pagination.totalPages || 1)}
                </span>
              </div>

              <div className="mt-3 overflow-x-auto rounded-2xl border border-[#9fc7b8]/20 bg-[#111916]/60">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#9fc7b8]/20 bg-[#1e2a25]/85 text-xs uppercase tracking-wider text-[#a9bcb3]">
                      {tab === 'works' ? (
                        <>
                          <th className="px-4 py-3.5">Tác phẩm</th>
                          <th className="px-4 py-3.5">Tác giả / Chủ dự án</th>
                          <th className="px-4 py-3.5">Trạng thái & Kiểm duyệt</th>
                          <th className="px-4 py-3.5 text-right">Thao tác</th>
                        </>
                      ) : tab === 'logs' ? (
                        <>
                          <th className="px-4 py-3.5">Thời gian & Quản trị viên</th>
                          <th className="px-4 py-3.5">Hành động</th>
                          <th className="px-4 py-3.5">Đối tượng & Lý do</th>
                          <th className="px-4 py-3.5">Thông báo Gmail</th>
                        </>
                      ) : (
                        <>
                          <th className="px-4 py-3.5">Tài khoản</th>
                          <th className="px-4 py-3.5">Vai trò & Trạng thái</th>
                          <th className="px-4 py-3.5">Tác phẩm sở hữu</th>
                          <th className="px-4 py-3.5 text-right">Thao tác</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#9fc7b8]/12">
                    {!loading && rows.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-sm text-[#93a79e]">
                          Không có dữ liệu phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    )}

                    {tab === 'works' &&
                      rows.map((item) => (
                        <tr key={item.id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="px-4 py-4 align-top">
                            <div className="font-semibold text-[#f1f0e9]">{item.title}</div>
                            <div className="mt-1 text-xs text-[#98aba2]">
                              {item.totalChapters} chương · {item.sourceLanguage} → {item.targetLanguage}
                            </div>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div className="text-sm text-[#e3e2da]">{item.author || 'Chưa cập nhật tác giả gốc'}</div>
                            <div className="mt-1 text-xs text-[#98aba2]">
                              Chủ dự án (OWNER): {item.uploader?.displayName || '—'}
                            </div>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full border border-[#9fc7b8]/25 bg-[#9fc7b8]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#cbe5da]">
                                {NOVEL_STATUS_LABELS[item.status] || item.status}
                              </span>
                              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#b4c4bc]">
                                {item.visibility}
                              </span>
                              {item.isSuspended && (
                                <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                                  Đang đình chỉ
                                </span>
                              )}
                            </div>
                            {item.isSuspended && item.suspendedReason && (
                              <p className="mt-2 max-w-xs rounded-xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-100/90">
                                Lý do: {item.suspendedReason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  openModerationModal({
                                    kind: 'novel-suspend',
                                    target: item,
                                    nextState: !item.isSuspended,
                                    requireReason: !item.isSuspended,
                                    title: item.isSuspended
                                      ? `Khôi phục tác phẩm “${item.title}”`
                                      : `Đình chỉ tác phẩm “${item.title}”`,
                                    subtitle: item.isSuspended
                                      ? 'Tác phẩm sẽ được phép hiển thị trở lại trên trang đọc công khai nếu đã có chương xuất bản.'
                                      : 'Tác phẩm sẽ bị ẩn ngay lập tức khỏi trang đọc công khai và chặn xuất bản chương mới.',
                                    defaultReason: item.isSuspended ? 'Nội dung đã được rà soát và đạt yêu cầu.' : '',
                                  })
                                }
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
                                  item.isSuspended
                                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                                }`}
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                                {item.isSuspended ? 'Khôi phục' : 'Đình chỉ'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openChaptersModal(item)}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3 text-xs font-medium text-[#dce8e2] hover:bg-white/10"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                Chương
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setEditWork({ ...item })}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3 text-xs font-medium text-[#dce8e2] hover:bg-white/10"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Sửa
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    !window.confirm(
                                      `Xóa vĩnh viễn “${item.title}” và toàn bộ chương, bản dịch, thuật ngữ?`
                                    )
                                  ) {
                                    return;
                                  }
                                  runAction(async () => {
                                    await novelApi.deleteNovel(item.id);
                                    setSelectedWork(null);
                                    if (rows.length === 1 && page > 1) setPage((prev) => prev - 1);
                                  }, `Đã xóa tác phẩm “${item.title}”.`);
                                }}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                    {(tab === 'users' || tab === 'authors') &&
                      rows.map((item) => (
                        <tr key={item.id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="px-4 py-4 align-top">
                            <div className="font-semibold text-[#f1f0e9]">{item.displayName}</div>
                            <div className="mt-1 text-xs text-[#98aba2]">{item.email}</div>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                  item.role === 'ADMIN'
                                    ? 'border-[#9fc7b8]/45 bg-[#9fc7b8]/20 text-[#d8f0e6]'
                                    : 'border-white/15 bg-white/5 text-[#c6d3cd]'
                                }`}
                              >
                                {item.role}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                  item.isLocked
                                    ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                                    : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                }`}
                              >
                                {item.isLocked ? 'Đã khóa' : 'Hoạt động'}
                              </span>
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#a6b8b0]">
                                {item.emailVerified ? 'Gmail đã xác minh' : 'Chưa xác minh'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <span className="text-base font-semibold text-[#e3e2da]">{item.totalNovels}</span>
                            <span className="ml-1 text-xs text-[#98aba2]">dự án</span>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                disabled={busy || item.id === user.id}
                                onClick={() =>
                                  openModerationModal({
                                    kind: 'user-lock',
                                    target: item,
                                    nextState: !item.isLocked,
                                    requireReason: !item.isLocked,
                                    title: item.isLocked
                                      ? `Mở khóa tài khoản ${item.displayName}`
                                      : `Khóa tài khoản ${item.displayName}`,
                                    subtitle: item.isLocked
                                      ? `Khôi phục quyền đăng nhập cho ${item.email}.`
                                      : `Thu hồi phiên đăng nhập hiện tại và chặn ${item.email} truy cập hệ thống.`,
                                    defaultReason: item.isLocked ? 'Đã xác minh và khôi phục quyền truy cập.' : '',
                                  })
                                }
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium disabled:opacity-40 ${
                                  item.isLocked
                                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                    : 'border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                                }`}
                              >
                                {item.isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                                {item.id === user.id
                                  ? 'Tài khoản hiện tại'
                                  : item.isLocked
                                    ? 'Mở khóa'
                                    : 'Khóa tài khoản'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => navigate('works', item)}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3 text-xs font-medium text-[#dce8e2] hover:bg-white/10"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                Xem tác phẩm
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                    {tab === 'logs' &&
                      rows.map((log) => {
                        const meta = ACTION_META[log.action] || {
                          label: log.action,
                          badgeClass: 'border-white/20 bg-white/10 text-white',
                        };
                        return (
                          <tr key={log.id} className="transition-colors hover:bg-white/[0.03]">
                            <td className="px-4 py-4 align-top">
                              <div className="text-xs font-medium text-[#dce6e1]">{formatDateTime(log.createdAt)}</div>
                              <div className="mt-1 text-xs text-[#98aba2]">
                                Admin: {log.admin?.displayName || 'Hệ thống'}
                              </div>
                            </td>
                            <td className="px-4 py-4 align-top">
                              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-4 py-4 align-top">
                              <div className="font-semibold text-[#f1f0e9]">{log.targetLabel}</div>
                              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#b2c2ba]">{log.reason}</p>
                            </td>
                            <td className="px-4 py-4 align-top">
                              {log.notifiedEmail ? (
                                <div className="space-y-1">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                      log.emailDelivered
                                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                        : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                                    }`}
                                  >
                                    <MailCheck className="h-3 w-3" />
                                    {log.emailDelivered ? 'Đã gửi Gmail' : 'Gửi lỗi / chưa gửi'}
                                  </span>
                                  <div className="text-[11px] text-[#8fa39a]">{log.notifiedEmail}</div>
                                </div>
                              ) : (
                                <span className="text-xs text-[#80948b]">Không gửi email</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || busy}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  className="rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#dce8e2] hover:bg-white/10 disabled:opacity-40"
                >
                  Trang trước
                </button>
                <span className="px-2 text-xs text-[#a5b7af]">
                  {page} / {Math.max(1, pagination.totalPages || 1)}
                </span>
                <button
                  type="button"
                  disabled={page >= (pagination.totalPages || 1) || busy}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#dce8e2] hover:bg-white/10 disabled:opacity-40"
                >
                  Trang sau
                </button>
              </div>
            </section>
          )}
        </main>
      </div>

      {moderationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="nv-glass-modal w-full max-w-lg rounded-3xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#f3f2eb]">{moderationModal.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#a8bab1]">{moderationModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setModerationModal(null)}
                className="rounded-xl p-1.5 text-[#a8bab1] hover:bg-white/10 hover:text-white"
                aria-label="Đóng hộp thoại"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={submitModerationModal}>
              <div>
                <label htmlFor="moderation-reason" className="mb-1.5 block text-xs font-medium text-[#c5d4cd]">
                  Lý do kiểm duyệt {moderationModal.requireReason ? '(bắt buộc, tối thiểu 5 ký tự)' : '(tùy chọn)'}
                </label>
                <textarea
                  id="moderation-reason"
                  rows={4}
                  required={moderationModal.requireReason}
                  value={moderationReason}
                  onChange={(event) => setModerationReason(event.target.value)}
                  placeholder="Ví dụ: Phát hiện nội dung vi phạm quy định cộng đồng hoặc chưa kiểm duyệt bản dịch..."
                  className="nv-glass-input w-full rounded-2xl p-3.5 text-sm text-[#f0efe8] placeholder:text-[#7c9087]"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#9fc7b8]/20 bg-white/[0.04] p-3.5 text-xs text-[#cad8d1]">
                <input
                  type="checkbox"
                  checked={notifyEmail}
                  onChange={(event) => setNotifyEmail(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#9fc7b8]"
                />
                <span>
                  <strong className="block text-[#eef2ec]">Gửi email thông báo qua Gmail</strong>
                  Hệ thống sẽ tự động gửi thông báo kèm lý do tới địa chỉ email của tài khoản / chủ dự án liên quan.
                </span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setModerationModal(null)}
                  className="rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-4 py-2.5 text-xs font-medium text-[#d4e1db] hover:bg-white/10"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                    moderationModal.nextState
                      ? 'border border-amber-400/40 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                      : 'nv-glass-pill-active'
                  }`}
                >
                  {busy ? 'Đang xử lý...' : 'Xác nhận & Lưu lịch sử'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedWork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="nv-glass-modal flex max-h-[84vh] w-full max-w-2xl flex-col rounded-3xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#f3f2eb]">Danh sách chương · {selectedWork.title}</h2>
                <p className="mt-1 text-xs text-[#a8bab1]">
                  Chỉ chương đã duyệt (REVIEWED) mới được xuất bản. Gỡ xuất bản để ẩn chương khỏi độc giả.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWork(null)}
                className="rounded-xl p-1.5 text-[#a8bab1] hover:bg-white/10 hover:text-white"
                aria-label="Đóng danh sách chương"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedWork.isSuspended && (
              <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-xs text-amber-100">
                Tác phẩm này đang bị <strong>đình chỉ</strong> ({selectedWork.suspendedReason || 'chưa ghi lý do'}). Không thể xuất bản chương mới cho tới khi khôi phục tác phẩm.
              </div>
            )}

            <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {chapters.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#9fc7b8]/25 bg-black/15 p-6 text-center text-sm text-[#98aba2]">
                  Tác phẩm này chưa có chương nào.
                </div>
              ) : (
                chapters.map((chapter) => (
                  <div
                    key={chapter.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#9fc7b8]/18 bg-[#121b18]/75 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#f0efe8]">
                        Chương #{chapter.chapterNumber} · {chapter.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#98aba2]">
                        Trạng thái: {CHAPTER_STATUS_LABELS[chapter.status] || chapter.status}
                      </div>
                    </div>
                    {['REVIEWED', 'PUBLISHED'].includes(chapter.status) && (
                      <button
                        type="button"
                        disabled={busy || (chapter.status === 'REVIEWED' && selectedWork.isSuspended)}
                        onClick={() => handleChapterPublication(chapter)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium disabled:opacity-40 ${
                          chapter.status === 'PUBLISHED'
                            ? 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                            : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        {chapter.status === 'PUBLISHED' ? 'Gỡ xuất bản' : 'Xuất bản'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {editWork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="nv-glass-modal w-full max-w-lg rounded-3xl p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-semibold text-[#f3f2eb]">Sửa thông tin tác phẩm</h2>
              <button
                type="button"
                onClick={() => setEditWork(null)}
                className="rounded-xl p-1.5 text-[#a8bab1] hover:bg-white/10 hover:text-white"
                aria-label="Đóng biểu mẫu sửa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form className="mt-4 space-y-3.5" onSubmit={handleSaveWorkEdit}>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#c5d4cd]">Tên tác phẩm</label>
                <input
                  required
                  value={editWork.title}
                  onChange={(event) => setEditWork({ ...editWork, title: event.target.value })}
                  className="nv-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#f0efe8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#c5d4cd]">Tác giả nguyên tác</label>
                <input
                  value={editWork.author || ''}
                  onChange={(event) => setEditWork({ ...editWork, author: event.target.value })}
                  className="nv-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#f0efe8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#c5d4cd]">Mô tả</label>
                <textarea
                  rows={4}
                  value={editWork.description || ''}
                  onChange={(event) => setEditWork({ ...editWork, description: event.target.value })}
                  className="nv-glass-input w-full rounded-xl p-3 text-sm text-[#f0efe8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#c5d4cd]">Trạng thái tác phẩm</label>
                <select
                  value={editWork.status}
                  onChange={(event) => setEditWork({ ...editWork, status: event.target.value })}
                  className="nv-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#f0efe8]"
                >
                  {Object.entries(NOVEL_STATUS_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditWork(null)}
                  className="rounded-xl border border-[#9fc7b8]/25 bg-white/5 px-4 py-2.5 text-xs font-medium text-[#d4e1db] hover:bg-white/10"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="nv-glass-pill-active rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
