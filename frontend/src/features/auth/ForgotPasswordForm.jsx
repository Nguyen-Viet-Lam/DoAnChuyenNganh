import React from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, RefreshCw } from 'lucide-react';

export default function ForgotPasswordForm({
  forgotStep,
  formData,
  loading,
  cooldown,
  inputClass,
  onChange,
  onBack,
  onRequestReset,
  onConfirmReset,
}) {
  return (
    <form
      onSubmit={forgotStep === 'request' ? onRequestReset : onConfirmReset}
      className="space-y-4"
    >
      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Email đã đăng ký</label>
        <div className="relative">
          <Mail className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={onChange}
            disabled={forgotStep === 'reset'}
            placeholder="email@gmail.com"
            className={inputClass}
          />
        </div>
      </div>

      {forgotStep === 'reset' && (
        <>
          <div>
            <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Mã OTP (6 chữ số)</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
              <input
                type="text"
                name="otp"
                inputMode="numeric"
                maxLength={6}
                value={formData.otp}
                onChange={onChange}
                placeholder="123456"
                className={`${inputClass} tracking-[0.25em] font-mono`}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Mật khẩu mới</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
              <input
                type="password"
                name="newPassword"
                value={formData.newPassword}
                onChange={onChange}
                placeholder="Tối thiểu 8 ký tự"
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Xác nhận mật khẩu mới</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
              <input
                type="password"
                name="confirmNewPassword"
                value={formData.confirmNewPassword}
                onChange={onChange}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] py-2.5 text-sm font-semibold text-[#161c1a] transition-all hover:bg-[#b2d4c7] disabled:opacity-60"
      >
        {loading
          ? 'Đang xử lý...'
          : forgotStep === 'request'
            ? 'Gửi mã OTP đặt lại mật khẩu'
            : 'Đặt lại mật khẩu'}
      </button>

      <div className="flex items-center justify-between pt-1 text-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-[#98a29b] hover:text-[#e3e2da]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại đăng nhập</span>
        </button>
        {forgotStep === 'reset' && (
          <button
            type="button"
            disabled={loading || cooldown > 0}
            onClick={onRequestReset}
            className="inline-flex items-center gap-1 text-[#9fc7b8] hover:underline disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{cooldown > 0 ? `Gửi lại (${cooldown}s)` : 'Gửi lại mã'}</span>
          </button>
        )}
      </div>
    </form>
  );
}
