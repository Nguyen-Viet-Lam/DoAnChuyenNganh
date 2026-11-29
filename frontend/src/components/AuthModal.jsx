import React, { useState } from 'react';
import { X, Lock, Mail, User, ArrowRight, AlertCircle, KeyRound } from 'lucide-react';
import { authApi } from '../services/api';

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const fillDemo = (email) => {
    setIsLogin(true);
    setError('');
    setFormData((prev) => ({ ...prev, email, password: 'Demo1234' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isLogin) {
      if (!formData.email || !formData.password) {
        setError('Vui lòng nhập đầy đủ email và mật khẩu');
        return;
      }
      setLoading(true);
      try {
        const res = await authApi.login(formData.email.trim(), formData.password);
        localStorage.setItem('token', res.data.token);
        const meRes = await authApi.getMe();
        onAuthSuccess(meRes.data);
        onClose();
      } catch (err) {
        if (!err.response) {
          setError('Không kết nối được máy chủ Backend (cổng 5000). Hãy kiểm tra server.');
        } else {
          setError(err.response?.data?.message || 'Sai email hoặc mật khẩu (nếu dùng DB mới, hãy dùng tài khoản Demo hoặc Đăng ký mới).');
        }
      } finally {
        setLoading(false);
      }
    } else {
      if (!formData.displayName || !formData.email || !formData.password) {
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
        await authApi.register(formData.email.trim(), formData.password, formData.displayName.trim());
        const loginRes = await authApi.login(formData.email.trim(), formData.password);
        localStorage.setItem('token', loginRes.data.token);
        const meRes = await authApi.getMe();
        onAuthSuccess(meRes.data);
        onClose();
      } catch (err) {
        if (!err.response) {
          setError('Không kết nối được máy chủ Backend (cổng 5000).');
        } else {
          setError(err.response?.data?.message || 'Đăng ký thất bại. Email có thể đã tồn tại.');
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const inputClass =
    'min-h-11 w-full rounded-xl border border-white/15 bg-[#161c1a]/90 py-2 pl-10 pr-3 text-sm text-[#e3e2da] placeholder-[#8e948d]/60 focus:border-[#9fc7b8] focus:outline-none focus:ring-1 focus:ring-[#9fc7b8]';

  return (
    <div className="nv-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-label="Xác thực tài khoản">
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
          <p className="mt-1 text-xs text-[#98a29b]">
            {isLogin ? 'Đăng nhập để mở thư viện truyện và trình biên tập song ngữ' : 'Tạo tài khoản dịch giả mới trong PostgreSQL'}
          </p>
        </div>

        <div className="grid grid-cols-2 border-b border-white/10 bg-[#18201d] text-sm font-medium">
          <button
            type="button"
            onClick={() => { setIsLogin(true); setError(''); }}
            className={`py-3 text-center transition-colors border-b-2 ${
              isLogin ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]' : 'border-transparent text-[#8e948d] hover:text-[#e3e2da]'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setIsLogin(false); setError(''); }}
            className={`py-3 text-center transition-colors border-b-2 ${
              !isLogin ? 'border-[#9fc7b8] text-[#9fc7b8] bg-[#1f2725]' : 'border-transparent text-[#8e948d] hover:text-[#e3e2da]'
            }`}
          >
            Đăng ký mới
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/55 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLogin && (
            <div className="rounded-xl border border-[#9fc7b8]/25 bg-[#161c1a]/80 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9fc7b8]">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Tài khoản mẫu có sẵn (Pass: Demo1234)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('demo@novelverse.local')}
                  className="min-h-8 rounded-lg border border-white/10 bg-[#1f2725] px-2.5 text-[11px] text-[#e3e2da] hover:border-[#9fc7b8]/50 transition-colors"
                >
                  Dịch giả Demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@novelverse.local')}
                  className="min-h-8 rounded-lg border border-white/10 bg-[#1f2725] px-2.5 text-[11px] text-[#e3e2da] hover:border-[#9fc7b8]/50 transition-colors"
                >
                  Quản trị Admin
                </button>
              </div>
            </div>
          )}

          {!isLogin && (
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
          )}

          <div>
            <label className="block text-xs font-medium text-[#98a29b] mb-1.5">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8e948d] absolute left-3.5 top-3.5" />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="demo@novelverse.local"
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
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </div>

          {!isLogin && (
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
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9fc7b8] py-2.5 text-sm font-semibold text-[#161c1a] transition-all hover:bg-[#b2d4c7] active:translate-y-px disabled:opacity-60"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-[#161c1a] border-t-transparent rounded-full animate-spin" />
                Đang xử lý...
              </span>
            ) : (
              <>
                <span>{isLogin ? 'Đăng nhập vào không gian' : 'Tạo tài khoản mới'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
