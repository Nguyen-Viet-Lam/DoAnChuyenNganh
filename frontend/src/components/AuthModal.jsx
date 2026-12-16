import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { authApi } from '../services/api';

function deliveryHint(deliveryMode) {
  if (deliveryMode === 'console-fallback') {
    return 'Chế độ dev (chưa cấu hình Gmail SMTP): hãy xem mã OTP 6 số tại cửa sổ terminal Backend.';
  }
  if (deliveryMode === 'smtp-failed') {
    return 'Chưa gửi được Gmail qua SMTP. Hãy kiểm tra cấu hình SMTP hoặc bấm Gửi lại mã OTP.';
  }
  return 'Mã OTP 6 số đã được gửi tới hộp thư Gmail của bạn (hiệu lực 10 phút).';
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [view, setView] = useState('login'); // 'login' | 'register' | 'verify' | 'forgot'
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'reset'
  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pendingEmail, setPendingEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const switchView = (nextView) => {
    setView(nextView);
    setError('');
    setNotice('');
    if (nextView === 'forgot') {
      setForgotStep('request');
    }
  };

  const finishAuthenticatedSession = async (token, fallbackUser = null) => {
    localStorage.setItem('token', token);
    try {
      const meRes = await authApi.getMe();
      onAuthSuccess(meRes.data);
    } catch (err) {
      if (fallbackUser) {
        onAuthSuccess(fallbackUser);
      } else {
        throw err;
      }
    }
    onClose();
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!formData.email.trim() || !formData.password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.login(formData.email.trim(), formData.password);
      await finishAuthenticatedSession(res.data.token);
    } catch (err) {
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000). Hãy kiểm tra server.');
      } else if (err.response.data?.code === 'EMAIL_NOT_VERIFIED') {
        const email = err.response.data?.email || formData.email.trim();
        setPendingEmail(email);
        setFormData((prev) => ({ ...prev, email, otp: '' }));
        setView('verify');
        setNotice('Tài khoản chưa xác minh Gmail. Nhập mã OTP đã nhận hoặc bấm Gửi lại mã OTP.');
      } else {
        setError(err.response?.data?.message || 'Sai email hoặc mật khẩu.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!formData.displayName.trim() || !formData.email.trim() || !formData.password) {
      setError('Vui lòng điền đầy đủ các trường thông tin');
      return;
    }
    if (formData.password.length < 8) {
      setError('Mật khẩu phải chứa ít nhất 8 ký tự');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      const regRes = await authApi.register(
        formData.email.trim(),
        formData.password,
        formData.displayName.trim()
      );
      const email = regRes.data?.email || formData.email.trim();
      setPendingEmail(email);
      setFormData((prev) => ({ ...prev, email, otp: '' }));
      setCooldown(60);
      setView('verify');
      setNotice(deliveryHint(regRes.data?.deliveryMode));
    } catch (err) {
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000).');
      } else {
        setError(err.response?.data?.message || 'Đăng ký thất bại. Email có thể đã tồn tại.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const targetEmail = (pendingEmail || formData.email).trim();
    const cleanOtp = formData.otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Mã OTP phải gồm đúng 6 chữ số');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.verifyEmail(targetEmail, cleanOtp);
      await finishAuthenticatedSession(res.data.token, res.data.user);
    } catch (err) {
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000).');
      } else {
        setError(err.response?.data?.message || 'Xác minh OTP thất bại.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    const targetEmail = (pendingEmail || formData.email).trim();
    if (!targetEmail) {
      setError('Thiếu địa chỉ email cần gửi lại mã');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await authApi.resendVerification(targetEmail);
      if (res.data?.alreadyVerified) {
        setView('login');
        setNotice(res.data.message);
      } else {
        setCooldown(60);
        setNotice(deliveryHint(res.data?.deliveryMode));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể gửi lại mã OTP lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const targetEmail = formData.email.trim();
    if (!targetEmail) {
      setError('Vui lòng nhập địa chỉ email đã đăng ký');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.forgotPassword(targetEmail);
      setPendingEmail(targetEmail);
      setForgotStep('reset');
      setCooldown(60);
      setNotice(res.data?.deliveryMode ? deliveryHint(res.data.deliveryMode) : res.data?.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể gửi yêu cầu đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const targetEmail = (pendingEmail || formData.email).trim();
    if (!/^\d{6}$/.test(formData.otp.trim())) {
      setError('Mã OTP phải gồm đúng 6 chữ số');
      return;
    }
    if (formData.newPassword.length < 8) {
      setError('Mật khẩu mới phải chứa ít nhất 8 ký tự');
      return;
    }
    if (formData.newPassword !== formData.confirmNewPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.resetPassword(targetEmail, formData.otp.trim(), formData.newPassword);
      setFormData((prev) => ({
        ...prev,
        email: targetEmail,
        password: '',
        otp: '',
        newPassword: '',
        confirmNewPassword: '',
      }));
      setView('login');
      setForgotStep('request');
      setNotice(res.data?.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập.');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'min-h-11 w-full rounded-xl border border-white/15 bg-[#161c1a]/90 py-2 pl-10 pr-3 text-sm text-[#e3e2da] placeholder-[#8e948d]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

  const subtitleByView = {
    login: 'Đăng nhập để mở thư viện truyện và trình biên tập song ngữ',
    register: 'Tạo tài khoản mới và xác minh bằng mã OTP gửi về Gmail',
    verify: 'Nhập mã OTP 6 số để hoàn tất kích hoạt tài khoản',
    forgot: 'Khôi phục mật khẩu bằng mã OTP gửi qua Gmail',
  };

  return (
    <div
      className="nv-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xác thực tài khoản"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#9fc7b8]/25 bg-[#1f2725]/95 text-[#e3e2da] shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85)] overflow-hidden relative">
        <div className="relative border-b border-white/10 bg-[#161c1a]/80 px-6 py-5 text-center">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1f2725] text-[#8e948d] hover:text-[#e3e2da]"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-[#9fc7b8]/35 bg-[#1f2725] shadow-inner">
            <span className="mark" data-mark="stack" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-medium tracking-tight text-[#e3e2da]">NovelVerse AI</h2>
          <p className="mt-1 text-xs text-[#98a29b]">{subtitleByView[view]}</p>
        </div>

        {(view === 'login' || view === 'register') && (
          <div className="grid grid-cols-2 border-b border-white/10 bg-[#18201d] text-sm font-medium">
            <button
              type="button"
              onClick={() => switchView('login')}
              className={`py-3 text-center transition-colors border-b-2 ${
                view === 'login'
                  ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]'
                  : 'border-transparent text-[#8e948d] hover:text-[#e3e2da]'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => switchView('register')}
              className={`py-3 text-center transition-colors border-b-2 ${
                view === 'register'
                  ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]'
                  : 'border-transparent text-[#8e948d] hover:text-[#e3e2da]'
              }`}
            >
              Đăng ký mới
            </button>
          </div>
        )}

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/55 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/45 flex items-start gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {view === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="email@gmail.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#98a29b]">Mật khẩu</label>
                  <button
                    type="button"
                    onClick={() => switchView('forgot')}
                    className="text-xs text-[#9fc7b8] hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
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
          )}

          {view === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Tên hiển thị / Bút danh</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    name="displayName"
                    value={formData.displayName}
                    onChange={handleChange}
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
                    onChange={handleChange}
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
                    onChange={handleChange}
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
                    onChange={handleChange}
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
          )}

          {view === 'verify' && (
            <form onSubmit={handleVerifyEmail} className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#161c1a]/70 p-3 text-xs text-[#b5bdb7]">
                Email chờ xác minh: <strong className="text-[#e3e2da]">{pendingEmail || formData.email}</strong>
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
                    value={formData.otp}
                    onChange={handleChange}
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
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1 text-[#98a29b] hover:text-[#e3e2da]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại đăng nhập</span>
                </button>
                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={handleResendOtp}
                  className="inline-flex items-center gap-1 text-[#9fc7b8] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{cooldown > 0 ? `Gửi lại (${cooldown}s)` : 'Gửi lại mã OTP'}</span>
                </button>
              </div>
            </form>
          )}

          {view === 'forgot' && (
            <form
              onSubmit={forgotStep === 'request' ? handleRequestPasswordReset : handleResetPassword}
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
                    onChange={handleChange}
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
                        onChange={handleChange}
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
                        onChange={handleChange}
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
                        onChange={handleChange}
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
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1 text-[#98a29b] hover:text-[#e3e2da]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại đăng nhập</span>
                </button>
                {forgotStep === 'reset' && (
                  <button
                    type="button"
                    disabled={loading || cooldown > 0}
                    onClick={handleRequestPasswordReset}
                    className="inline-flex items-center gap-1 text-[#9fc7b8] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{cooldown > 0 ? `Gửi lại (${cooldown}s)` : 'Gửi lại mã'}</span>
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
