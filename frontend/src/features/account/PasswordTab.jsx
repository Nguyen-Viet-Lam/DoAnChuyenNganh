import React, { useState } from 'react';
import { authApi } from '../../api/auth.api';
import { ACCOUNT_INPUT_CLASS, AccountMessage } from './AccountMessage';

export default function PasswordTab() {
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
      await authApi.changePassword(form.oldPassword, form.newPassword);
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
        <input
          className={ACCOUNT_INPUT_CLASS}
          type="password"
          name="oldPassword"
          autoComplete="current-password"
          value={form.oldPassword}
          onChange={updateField}
          required
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Mật khẩu mới</span>
          <input
            className={ACCOUNT_INPUT_CLASS}
            type="password"
            name="newPassword"
            autoComplete="new-password"
            minLength="8"
            maxLength="128"
            value={form.newPassword}
            onChange={updateField}
            required
          />
        </label>
        <label className="space-y-1.5 text-sm font-semibold text-[#d2d8d4]">
          <span>Xác nhận mật khẩu mới</span>
          <input
            className={ACCOUNT_INPUT_CLASS}
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            minLength="8"
            maxLength="128"
            value={form.confirmPassword}
            onChange={updateField}
            required
          />
        </label>
      </div>
      <AccountMessage value={message} />
      <button
        disabled={saving}
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9fc7b8] px-5 text-sm font-semibold text-[#161c1a] hover:bg-[#b8dacd] active:translate-y-px disabled:opacity-60"
      >
        {saving ? 'Đang cập nhật' : 'Đổi mật khẩu'}
      </button>
    </form>
  );
}

