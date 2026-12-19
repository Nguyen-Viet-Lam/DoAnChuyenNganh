import React, { useCallback, useEffect, useState } from 'react';
import { LoaderCircle, LockKeyhole, Search, UnlockKeyhole } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { ACCOUNT_INPUT_CLASS, AccountMessage } from './AccountMessage';

export default function UsersTab({ currentUserId }) {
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
          <input
            className={`${ACCOUNT_INPUT_CLASS} pl-9`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm theo tên hoặc email"
          />
        </label>
        <button className="min-h-11 rounded-lg border border-[#4c5d56] px-4 text-sm font-semibold text-[#d2d8d4] hover:bg-[#1d2723]">
          Tìm người dùng
        </button>
      </form>
      <AccountMessage value={message} />
      {loading ? (
        <div className="flex min-h-48 items-center justify-center">
          <LoaderCircle className="h-6 w-6 animate-spin text-[#9fc7b8]" />
        </div>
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
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${item.role === 'ADMIN' ? 'bg-[#3a3020] text-amber-200' : 'bg-[#26312d] text-[#aeb9b3]'}`}>
                      {item.role}
                    </span>
                    {item.isLocked && (
                      <span className="rounded-md bg-[#3a2226] px-2 py-0.5 text-xs font-semibold text-rose-300">
                        Đã khóa
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-[#93a199]">{item.email} · {item.totalNovels || 0} truyện</p>
                </div>
                <button
                  type="button"
                  disabled={item.id === currentUserId || changingId === item.id}
                  onClick={() => toggleLock(item)}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                    item.isLocked ? 'border-emerald-200 text-emerald-200 hover:bg-[#1f352d]' : 'border-rose-200 text-rose-300 hover:bg-[#3a2226]'
                  }`}
                >
                  {changingId === item.id ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : item.isLocked ? (
                    <UnlockKeyhole className="h-4 w-4" />
                  ) : (
                    <LockKeyhole className="h-4 w-4" />
                  )}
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

