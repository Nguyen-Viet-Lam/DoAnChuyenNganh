import React from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react';

export default function LoginForm({ formData, loading, inputClass, onChange, onForgot, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Email</label>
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
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-medium text-[#98a29b]">Mật khẩu</label>
          <button type="button" onClick={onForgot} className="rounded-md bg-transparent px-1 py-0.5 text-xs font-medium text-[#9fc7b8] transition-colors hover:text-[#c1e2d5] hover:underline">
            Quên mật khẩu?
          </button>
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="password"
            name="password"
            value={formData.password}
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
        {loading ? 'Đang xử lý...' : (
          <>
            <span>Đăng nhập vào không gian</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </form>
  );
}

