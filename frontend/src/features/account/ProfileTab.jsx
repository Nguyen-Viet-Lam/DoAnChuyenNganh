import React, { useState } from 'react';
import { authApi } from '../../api/auth.api';
import { ACCOUNT_INPUT_CLASS, AccountMessage } from './AccountMessage';

export default function ProfileTab({ user, onUserChange }) {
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
          <input className={`${ACCOUNT_INPUT_CLASS} bg-[#26312d] text-[#93a199]`} value={user.email} disabled />
        </label>
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Vai trò</span>
          <input
            className={`${ACCOUNT_INPUT_CLASS} bg-[#26312d] text-[#93a199]`}
            value={user.role === 'ADMIN' ? 'Quản trị viên' : 'Người dùng'}
            disabled
          />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
        <span>Tên hiển thị</span>
        <input
          className={ACCOUNT_INPUT_CLASS}
          maxLength="80"
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value);
            setMessage(null);
          }}
        />
      </label>
      <AccountMessage value={message} />
      <button
        disabled={saving}
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9fc7b8] px-5 text-sm font-semibold text-[#161c1a] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-60"
      >
        {saving ? 'Đang lưu' : 'Lưu thông tin'}
      </button>
    </form>
  );
}

