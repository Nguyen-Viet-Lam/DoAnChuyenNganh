import React from 'react';
import { ArrowRight, Lock, Mail, User } from 'lucide-react';

export default function RegisterForm({ formData, loading, inputClass, onChange, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Tên hiển thị / Bút danh</label>
        <div className="relative">
          <User className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="text"
            name="displayName"
            value={formData.displayName}
            onChange={onChange}
            placeholder="Ví dụ: Nguyễn Viết Lãm"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Email (Gmail)</label>
        <div className="relative">
          <Mail className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={onChange}
            placeholder="email@gmail.com"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Mật khẩu</label>
        <div className="relative">
          <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={onChange}
            placeholder="Tối thiểu 8 ký tự"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Xác nhận mật khẩu</label>
        <div className="relative">
          <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={onChange}
            placeholder="••••••••"
            className={inputClass}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] py-2.5 text-sm font-semibold text-[#161c1a] transition-all hover:bg-[#b2d4c7] active:translate-y-px disabled:opacity-60"
      >
        {loading ? 'Đang gửi OTP...' : (
          <>
            <span>Tạo tài khoản & nhận mã OTP</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </form>
  );
}

