import React from 'react';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';

export default function VerifyOtpForm({
  targetEmail,
  otp,
  loading,
  cooldown,
  inputClass,
  onChange,
  onBack,
  onResend,
  onSubmit,
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#161c1a]/70 p-3 text-xs text-[#b5bdb7]">
        Email chờ xác minh: <strong className="text-[#e3e2da]">{targetEmail}</strong>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Mã OTP (6 chữ số)</label>
        <div className="relative">
          <ShieldCheck className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
          <input
            type="text"
            name="otp"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={onChange}
            placeholder="123456"
            className={`${inputClass} tracking-[0.25em] font-mono`}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] py-2.5 text-sm font-semibold text-[#161c1a] transition-all hover:bg-[#b2d4c7] disabled:opacity-60"
      >
        {loading ? 'Đang xác minh...' : 'Xác minh & đăng nhập'}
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
        <button
          type="button"
          disabled={loading || cooldown > 0}
          onClick={onResend}
          className="inline-flex items-center gap-1 text-[#9fc7b8] hover:underline disabled:opacity-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{cooldown > 0 ? `Gửi lại (${cooldown}s)` : 'Gửi lại mã OTP'}</span>
        </button>
      </div>
    </form>
  );
}

