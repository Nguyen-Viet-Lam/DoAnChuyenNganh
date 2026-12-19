import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react';
import PasswordTab from './PasswordTab';
import ProfileTab from './ProfileTab';
import UsersTab from './UsersTab';

export default function AccountModal({ isOpen, onClose, user, onUserChange }) {
  const [tab, setTab] = useState('profile');

  if (!isOpen || !user) return null;
  const activeTab = tab === 'users' && user.role !== 'ADMIN' ? 'profile' : tab;
  const tabs = [
    { id: 'profile', label: 'Hồ sơ', icon: UserRound },
    { id: 'password', label: 'Mật khẩu', icon: KeyRound },
    ...(user.role === 'ADMIN' ? [{ id: 'users', label: 'Người dùng', icon: UsersRound }] : []),
  ];

  return (
    <div
      className="nv-modal fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
    >
      <div className="nv-glass-modal max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-3xl">
        <div className="flex items-start justify-between border-b border-[#9fc7b8]/20 bg-[#141d1a]/70 px-5 py-4 backdrop-blur-xl sm:px-6">
          <div>
            <div className="flex items-center gap-2 text-[#9fc7b8]">
              {user.role === 'ADMIN' ? <ShieldCheck className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
              <span className="text-sm font-semibold">Tài khoản NovelVerse</span>
            </div>
            <h2 id="account-title" className="mt-1 text-xl font-semibold text-[#e3e2da]">Thông tin và bảo mật</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('profile');
              onClose();
            }}
            aria-label="Đóng cửa sổ tài khoản"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-[#93a199] hover:bg-[#26312d] hover:text-[#e3e2da]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-[28rem] sm:grid-cols-[12rem_1fr]">
          <nav
            className="flex gap-1.5 border-b border-[#9fc7b8]/18 bg-[#141c19]/60 p-3 sm:flex-col sm:border-b-0 sm:border-r"
            aria-label="Cài đặt tài khoản"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex min-h-11 flex-1 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all sm:flex-none ${
                    activeTab === item.id ? 'nv-glass-pill-active' : 'text-[#aeb9b3] hover:bg-white/[0.06] hover:text-[#e3e2da]'
                  }`}
                >
                  <Icon className="h-4 w-4" /> {item.label}
                </button>
              );
            })}
          </nav>
          <div className="max-h-[65vh] overflow-y-auto p-5 sm:p-6">
            {activeTab === 'profile' && <ProfileTab user={user} onUserChange={onUserChange} />}
            {activeTab === 'password' && <PasswordTab />}
            {activeTab === 'users' && user.role === 'ADMIN' && <UsersTab currentUserId={user.id} />}
          </div>
        </div>
      </div>
    </div>
  );
}

