import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle, CheckCircle2, KeyRound, LoaderCircle, LockKeyhole, Search, ShieldCheck,
  UnlockKeyhole, UserRound, UsersRound, X,
} from 'lucide-react';
import { adminApi, authApi } from '../services/api';

const inputClass = 'min-h-11 w-full rounded-lg border border-[#52655d] bg-[#161c1a] px-3 text-sm text-[#e3e2da] placeholder-[#7f8e87] focus:border-[#9fc7b8] focus:outline-none focus:ring-2 focus:ring-[#9fc7b8]/25';

function Message({ value }) {
  if (!value) return null;
  const success = value.type === 'success';
  const Icon = success ? CheckCircle2 : AlertCircle;
  return (
    <div role="status" className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${success ? 'border-emerald-200 bg-[#1f352d] text-emerald-200' : 'border-rose-200 bg-[#3a2226] text-rose-200'}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{value.text}</span>
    </div>
  );
}

function ProfileTab({ user, onUserChange }) {
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    if (!displayName.trim()) {
      setMessage({ type: 'error', text: 'Tên hiển thị không được để trống.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const response = await authApi.updateProfile(displayName.trim());
      onUserChange(response.data.data);
      setMessage({ type: 'success', text: 'Đã cập nhật thông tin cá nhân.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Không thể cập nhật thông tin.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Email</span>
          <input className={`${inputClass} bg-[#26312d] text-[#93a199]`} value={user.email} disabled />
        </label>
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Vai trò</span>
          <input className={`${inputClass} bg-[#26312d] text-[#93a199]`} value={user.role === 'ADMIN' ? 'Quản trị viên' : 'Người dùng'} disabled />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
        <span>Tên hiển thị</span>
        <input className={inputClass} maxLength="80" value={displayName} onChange={(event) => { setDisplayName(event.target.value); setMessage(null); }} />
      </label>
      <Message value={message} />
      <button disabled={saving} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9fc7b8] px-5 text-sm font-semibold text-[#161c1a] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-60">
        {saving ? 'Đang lưu' : 'Lưu thông tin'}
      </button>
    </form>
  );
}

function PasswordTab() {
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const updateField = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setMessage(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.newPassword.length < 8 || form.newPassword.length > 128) {
      setMessage({ type: 'error', text: 'Mật khẩu mới phải có từ 8 đến 128 ký tự.' });
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }
    setSaving(true);
    try {
      const response = await authApi.changePassword(form.oldPassword, form.newPassword);
      if (response.data?.token) {
        localStorage.setItem('token', response.data.token);
      }
      setForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setMessage({ type: 'success', text: 'Đã đổi mật khẩu.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Không thể đổi mật khẩu.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
        <span>Mật khẩu hiện tại</span>
        <input className={inputClass} type="password" name="oldPassword" autoComplete="current-password" value={form.oldPassword} onChange={updateField} required />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Mật khẩu mới</span>
          <input className={inputClass} type="password" name="newPassword" autoComplete="new-password" minLength="8" maxLength="128" value={form.newPassword} onChange={updateField} required />
        </label>
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Xác nhận mật khẩu mới</span>
          <input className={inputClass} type="password" name="confirmPassword" autoComplete="new-password" minLength="8" maxLength="128" value={form.confirmPassword} onChange={updateField} required />
        </label>
      </div>
      <Message value={message} />
      <button disabled={saving} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9fc7b8] px-5 text-sm font-semibold text-[#161c1a] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-60">
        {saving ? 'Đang cập nhật' : 'Đổi mật khẩu'}
      </button>
    </form>
  );
}

function UsersTab({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [changingId, setChangingId] = useState(null);
  const [message, setMessage] = useState(null);

  const loadUsers = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const response = await adminApi.getUsers({ q: query || undefined, limit: 100 });
      setUsers(response.data.data || []);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Không thể tải danh sách người dùng.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial remote collection load.
    // oxlint-disable-next-line react/set-state-in-effect
    loadUsers();
  }, [loadUsers]);

  const submitSearch = (event) => {
    event.preventDefault();
    loadUsers(search.trim());
  };

  const toggleLock = async (user) => {
    setChangingId(user.id);
    setMessage(null);
    try {
      const response = await adminApi.setUserLocked(user.id, !user.isLocked);
      setUsers((items) => items.map((item) => (item.id === user.id ? { ...item, ...response.data.data } : item)));
      setMessage({ type: 'success', text: response.data.message });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Không thể cập nhật tài khoản.' });
    } finally {
      setChangingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submitSearch} className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Tìm người dùng</span>
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-[#7f8e87]" />
          <input className={`${inputClass} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên hoặc email" />
        </label>
        <button className="min-h-11 rounded-lg border border-[#4c5d56] px-4 text-sm font-semibold text-[#d2d8d4] hover:bg-[#1d2723]">Tìm người dùng</button>
      </form>
      <Message value={message} />
      {loading ? (
        <div className="flex min-h-48 items-center justify-center"><LoaderCircle className="h-6 w-6 animate-spin text-[#9fc7b8]" /></div>
      ) : users.length === 0 ? (
        <p className="py-12 text-center text-sm text-[#93a199]">Không tìm thấy người dùng.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#3a4943]">
          <div className="max-h-80 divide-y divide-[#3a4943] overflow-y-auto">
            {users.map((item) => (
              <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="truncate text-sm text-[#e3e2da]">{item.displayName}</strong>
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${item.role === 'ADMIN' ? 'bg-[#3a3020] text-amber-200' : 'bg-[#26312d] text-[#aeb9b3]'}`}>{item.role}</span>
                    {item.isLocked && <span className="rounded-md bg-[#3a2226] px-2 py-0.5 text-xs font-semibold text-rose-300">Đã khóa</span>}
                  </div>
                  <p className="mt-1 truncate text-sm text-[#93a199]">{item.email} · {item.totalNovels || 0} truyện</p>
                </div>
                <button
                  type="button"
                  disabled={item.id === currentUserId || changingId === item.id}
                  onClick={() => toggleLock(item)}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${item.isLocked ? 'border-emerald-200 text-emerald-200 hover:bg-[#1f352d]' : 'border-rose-200 text-rose-300 hover:bg-[#3a2226]'}`}
                >
                  {changingId === item.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : item.isLocked ? <UnlockKeyhole className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
                  {item.id === currentUserId ? 'Tài khoản hiện tại' : item.isLocked ? 'Mở khóa' : 'Khóa tài khoản'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AccountModal({ isOpen, onClose, user, onUserChange }) {
  const [tab, setTab] = useState('profile');

  if (!isOpen || !user) return null;
  const activeTab = tab === 'users' && user.role !== 'ADMIN' ? 'profile' : tab;
  const tabs = [
    { id: 'profile', label: 'Hồ sơ', icon: UserRound },
    { id: 'password', label: 'Mật khẩu', icon: KeyRound },
    ...(user.role === 'ADMIN' ? [{ id: 'users', label: 'Người dùng', icon: UsersRound }] : []),
  ];

  return (
    <div className="nv-modal fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-[#3a4943] bg-[#212b27] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#3a4943] px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2 text-[#9fc7b8]">
              {user.role === 'ADMIN' ? <ShieldCheck className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
              <span className="text-sm font-semibold">Tài khoản NovelVerse</span>
            </div>
            <h2 id="account-title" className="mt-1 text-xl font-semibold text-[#e3e2da]">Thông tin và bảo mật</h2>
          </div>
          <button type="button" onClick={() => { setTab('profile'); onClose(); }} aria-label="Đóng cửa sổ tài khoản" className="flex h-11 w-11 items-center justify-center rounded-lg text-[#93a199] hover:bg-[#26312d] hover:text-[#e3e2da]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-[28rem] sm:grid-cols-[12rem_1fr]">
          <nav className="flex gap-1 border-b border-[#3a4943] bg-[#1d2723] p-3 sm:flex-col sm:border-b-0 sm:border-r" aria-label="Cài đặt tài khoản">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`inline-flex min-h-11 flex-1 items-center gap-2 rounded-lg px-3 text-sm font-semibold sm:flex-none ${activeTab === item.id ? 'bg-[#9fc7b8] text-[#161c1a]' : 'text-[#aeb9b3] hover:bg-[#212b27] hover:text-[#e3e2da]'}`}>
                  <Icon className="h-4 w-4" /> {item.label}
                </button>
              );
            })}
          </nav>
          <div className="max-h-[65vh] overflow-y-auto p-5 sm:p-6">
            {activeTab === 'profile' && <ProfileTab user={user} onUserChange={onUserChange} />}
            {activeTab === 'password' && <PasswordTab />}
            {activeTab === 'users' && user.role === 'ADMIN' && <UsersTab currentUserId={user.id} />}
          </div>
        </div>
      </div>
    </div>
  );
}
