import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import ForgotPasswordForm from './ForgotPasswordForm';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import VerifyOtpForm from './VerifyOtpForm';

function deliveryHint(deliveryMode) {
  if (deliveryMode === 'console-fallback') {
    return 'Chế độ dev (chưa cấu hình Gmail SMTP): hãy xem mã OTP 6 số tại cửa sổ terminal Backend.';
  }
  if (deliveryMode === 'smtp-failed') {
    return 'Chưa gửi được Gmail qua SMTP. Hãy kiểm tra cấu hình SMTP hoặc bấm Gửi lại mã OTP.';
  }
  return 'Mã OTP 6 số đã được gửi tới hộp thư Gmail của bạn (hiệu lực 10 phút).';
}

const INPUT_CLASS =
  'nv-glass-input min-h-11 w-full rounded-xl py-2 pl-10 pr-3 text-sm text-[#e3e2da] placeholder-[#8e948d]/65';

const SUBTITLES = {
  login: 'Đăng nhập để mở thư viện truyện và trình biên tập song ngữ',
  register: 'Tạo tài khoản mới và xác minh bằng mã OTP gửi về Gmail',
  verify: 'Nhập mã OTP 6 số để hoàn tất kích hoạt tài khoản',
  forgot: 'Khôi phục mật khẩu bằng mã OTP gửi qua Gmail',
};

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [view, setView] = useState('login');
  const [forgotStep, setForgotStep] = useState('request');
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

  const handleChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }));
    setError('');
  };

  const switchView = (nextView) => {
    setView(nextView);
    setError('');
    setNotice('');
    if (nextView === 'forgot') setForgotStep('request');
  };

  const finishAuthenticatedSession = async (fallbackUser = null) => {
    try {
      const meRes = await authApi.getMe();
      onAuthSuccess(meRes.data);
    } catch (err) {
      if (fallbackUser) onAuthSuccess(fallbackUser);
      else throw err;
    }
    onClose();
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!formData.email.trim() || !formData.password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }
    setLoading(true);
    try {
      await authApi.login(formData.email.trim(), formData.password);
      await finishAuthenticatedSession();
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

  const handleRegister = async (event) => {
    event.preventDefault();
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

  const handleVerifyEmail = async (event) => {
    event.preventDefault();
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
      await finishAuthenticatedSession(res.data.user);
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
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000).');
      } else {
        setError(err.response?.data?.message || 'Không thể gửi lại mã OTP lúc này.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPasswordReset = async (event) => {
    event.preventDefault();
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
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000).');
      } else {
        setError(err.response?.data?.message || 'Không thể gửi yêu cầu đặt lại mật khẩu.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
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
      if (!err.response) {
        setError('Không kết nối được máy chủ Backend (cổng 5000).');
      } else {
        setError(err.response?.data?.message || 'Không thể đặt lại mật khẩu.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="nv-modal nv-auth fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xác thực tài khoản"
    >
      <div className="nv-glass-modal w-full max-w-md rounded-3xl text-[#e3e2da] overflow-hidden relative">
        <div className="relative border-b border-[#9fc7b8]/20 bg-[#141d1a]/70 px-6 py-5 text-center backdrop-blur-xl">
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
          <p className="mt-1 text-xs text-[#98a29b]">{SUBTITLES[view]}</p>
        </div>

        {(view === 'login' || view === 'register') && (
          <div className="grid grid-cols-2 border-b border-white/10 bg-[#18201d] text-sm font-medium">
            <button
              type="button"
              onClick={() => switchView('login')}
              aria-pressed={view === 'login'}
              className={`py-3 text-center transition-colors border-b-2 ${
                view === 'login'
                  ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]'
                  : 'border-transparent bg-transparent text-[#c5d0c9] hover:bg-[#26332d] hover:text-[#e3e2da]'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => switchView('register')}
              aria-pressed={view === 'register'}
              className={`py-3 text-center transition-colors border-b-2 ${
                view === 'register'
                  ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]'
                  : 'border-transparent bg-transparent text-[#c5d0c9] hover:bg-[#26332d] hover:text-[#e3e2da]'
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
            <LoginForm
              formData={formData}
              loading={loading}
              inputClass={INPUT_CLASS}
              onChange={handleChange}
              onForgot={() => switchView('forgot')}
              onSubmit={handleLogin}
            />
          )}
          {view === 'register' && (
            <RegisterForm
              formData={formData}
              loading={loading}
              inputClass={INPUT_CLASS}
              onChange={handleChange}
              onSubmit={handleRegister}
            />
          )}
          {view === 'verify' && (
            <VerifyOtpForm
              targetEmail={pendingEmail || formData.email}
              otp={formData.otp}
              loading={loading}
              cooldown={cooldown}
              inputClass={INPUT_CLASS}
              onChange={handleChange}
              onBack={() => switchView('login')}
              onResend={handleResendOtp}
              onSubmit={handleVerifyEmail}
            />
          )}
          {view === 'forgot' && (
            <ForgotPasswordForm
              forgotStep={forgotStep}
              formData={formData}
              loading={loading}
              cooldown={cooldown}
              inputClass={INPUT_CLASS}
              onChange={handleChange}
              onBack={() => switchView('login')}
              onRequestReset={handleRequestPasswordReset}
              onConfirmReset={handleResetPassword}
            />
          )}
        </div>
      </div>
    </div>
  );
}

