import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Glasses, LayoutDashboard, Library, LogOut, ShieldCheck, UserRound, UsersRound } from 'lucide-react';
import AccountModal from './components/AccountModal';
import AuthModal from './components/AuthModal';
import BilingualEditor from './components/BilingualEditor';
import LandingPage from './components/LandingPage';
import NovelLibrary from './components/NovelLibrary';
import CollaborationDashboard from './components/CollaborationDashboard';
import PublicReader from './components/PublicReader';
import WorkspaceDashboard from './components/WorkspaceDashboard';
import { authApi } from './services/api';
import { pushAppUrl, readAppUrl } from './utils/urlState';

export default function App() {
  const [view, setView] = useState(() => readAppUrl().view);
  const [selectedChapterId, setSelectedChapterId] = useState(() => {
    const initial = readAppUrl();
    return initial.view === 'editor' ? initial.chapterId : null;
  });
  const [user, setUser] = useState(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(localStorage.getItem('token')));
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return undefined;
    authApi.getMe()
      .then((response) => setUser(response.data))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setCheckingAuth(false));
    return undefined;
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setSelectedChapterId(null);
      setView('library');
      notify('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error');
    };
    window.addEventListener('novelverse:session-expired', handleExpired);
    return () => window.removeEventListener('novelverse:session-expired', handleExpired);
  }, [notify]);

  useEffect(() => {
    const handlePopState = () => {
      const urlState = readAppUrl();
      setSelectedChapterId(urlState.view === 'editor' ? urlState.chapterId : null);
      setView(urlState.view);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { /* Best-effort server token revocation. */ }
    localStorage.removeItem('token');
    setUser(null);
    setSelectedChapterId(null);
    setView('library');
    pushAppUrl({});
  };

  const navigateWorkspace = useCallback((nextView, chapterId = null) => {
    if (nextView === 'editor' && chapterId) {
      setSelectedChapterId(chapterId);
      setView('editor');
      pushAppUrl({ view: 'editor', chapter: chapterId });
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    setView(nextView);
    if (nextView !== 'editor') {
      pushAppUrl({ view: nextView });
    }
  }, []);

  const openEditor = (chapterId) => navigateWorkspace('editor', chapterId);

  const goToLibrary = () => {
    setSelectedChapterId(null);
    navigateWorkspace('library');
  };

  if (checkingAuth) {
    return (
      <main id="top" className="min-h-screen flex items-center justify-center bg-[#18201d] text-sm text-[#aeb9b3]">
        Đang kiểm tra phiên đăng nhập...
      </main>
    );
  }

  if (!user) {
    if (view === 'reader') {
      return (
        <>
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onAuthSuccess={(userData) => {
              const current = readAppUrl();
              setUser(userData);
              setView('reader');
              pushAppUrl({
                view: 'reader',
                ...(current.novelId ? { novel: current.novelId } : {}),
                ...(current.chapterId ? { chapter: current.chapterId } : {}),
              }, { replace: true });
            }}
          />
          <PublicReader standalone onBack={() => { setView('library'); pushAppUrl({}); }} onLogin={() => setIsAuthOpen(true)} />
        </>
      );
    }
    return (
      <>
        <AuthModal
          isOpen={isAuthOpen}
          onClose={() => setIsAuthOpen(false)}
          onAuthSuccess={(userData) => {
            setUser(userData);
            const current = readAppUrl();
            const targetView = current.view === 'editor' && !current.chapterId ? 'library' : current.view;
            setSelectedChapterId(targetView === 'editor' ? current.chapterId : null);
            setView(targetView);
            pushAppUrl({
              view: targetView,
              ...(current.novelId ? { novel: current.novelId } : {}),
              ...(current.chapterId ? { chapter: current.chapterId } : {}),
            }, { replace: true });
          }}
        />
        {toast && (
          <div role="status" className={`fixed bottom-5 right-5 z-[70] max-w-sm rounded-lg border px-4 py-3 text-sm font-medium shadow-2xl ${toast.type === 'error' ? 'border-rose-500/40 bg-[#3a2226] text-rose-200' : 'border-[#9fc7b8]/40 bg-[#212b27] text-[#e3e2da]'}`}>
            {toast.message}
          </div>
        )}
        <LandingPage onOpenAuth={() => setIsAuthOpen(true)} onOpenReader={() => { setView('reader'); pushAppUrl({ reader: '1' }); }} />
      </>
    );
  }

  return (
    <div className="nv-workspace min-h-screen bg-[#18201d] text-[#e3e2da]">
      <a href="#main-content" className="skip-link">Chuyển đến nội dung chính</a>

      {toast && (
        <div role="status" className={`fixed bottom-5 right-5 z-[70] max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl ${toast.type === 'error' ? 'border-rose-500/40 bg-[#3a2226] text-rose-200' : 'border-[#9fc7b8]/35 bg-[#212b27] text-[#e3e2da]'}`}>
          {toast.message}
        </div>
      )}

      {view !== 'editor' && <header className="fixed inset-x-0 top-0 z-40 h-[72px] border-b border-[#3a4943] bg-[#18201d]/95 backdrop-blur-md">
        <nav className="wrap flex h-full items-center justify-between" aria-label="Điều hướng làm việc">
          <button type="button" onClick={goToLibrary} className="flex min-h-11 items-center gap-3 rounded-lg text-left text-[#e3e2da] hover:opacity-90">
            <span className="mark" data-mark="stack" aria-hidden="true" />
            <strong className="text-base font-medium tracking-tight">NovelVerse AI</strong>
          </button>

          <div className="hidden items-center gap-1 rounded-xl border border-[#3a4943] bg-[#212b27] p-1 text-xs sm:flex">
            <button
              type="button"
              onClick={() => navigateWorkspace('dashboard')}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors ${view === 'dashboard' ? 'bg-[#9fc7b8] text-[#18201d]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" /> Tổng quan
            </button>
            <button
              type="button"
              onClick={() => navigateWorkspace('reader')}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors ${view === 'reader' ? 'bg-[#9fc7b8] text-[#18201d]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
            >
              <Glasses className="h-3.5 w-3.5" /> Đọc truyện
            </button>
            <button
              type="button"
              onClick={() => navigateWorkspace('collaboration')}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors ${view === 'collaboration' ? 'bg-[#9fc7b8] text-[#18201d]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
            >
              <UsersRound className="h-3.5 w-3.5" /> Cộng tác
            </button>
            <button
              type="button"
              onClick={goToLibrary}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors ${view === 'library' ? 'bg-[#9fc7b8] text-[#18201d]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
            >
              <Library className="h-3.5 w-3.5" /> Thư viện
            </button>
            <button
              type="button"
              disabled={!selectedChapterId}
              onClick={() => selectedChapterId && openEditor(selectedChapterId)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors disabled:opacity-35 ${view === 'editor' ? 'bg-[#9fc7b8] text-[#18201d]' : 'text-[#aeb9b3] hover:text-[#e3e2da]'}`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Biên tập
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsAccountOpen(true)}
              aria-label="Mở cài đặt tài khoản"
              className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#3a4943] bg-[#212b27] px-3 py-1.5 text-right hover:border-[#9fc7b8]/45"
            >
              <UserRound className="h-4 w-4 text-[#9fc7b8] sm:hidden" />
              <div className="hidden text-right md:block">
                <div className="flex items-center justify-end gap-1.5 text-xs font-medium text-[#e3e2da]">
                  {user.displayName}
                  {user.role === 'ADMIN' && <ShieldCheck className="h-3.5 w-3.5 text-[#9fc7b8]" />}
                </div>
                <div className="text-[11px] text-[#aeb9b3]">{user.email}</div>
              </div>
              <span className="hidden text-xs font-medium text-[#9fc7b8] sm:inline md:hidden">Tài khoản</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#3a4943] bg-[#212b27] text-[#aeb9b3] hover:border-[#9fc7b8]/40 hover:text-[#e3e2da]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </nav>
      </header>}

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={user}
        onUserChange={(updatedUser) => setUser((prev) => ({ ...prev, ...updatedUser }))}
      />

      <div id="main-content" className={view === 'editor' ? '' : 'pt-[72px]'}>
        {view !== 'editor' && <div className="wrap flex items-center gap-1 overflow-x-auto pt-4 sm:hidden" aria-label="Điều hướng nhanh">
          <button
            type="button"
            onClick={() => navigateWorkspace('dashboard')}
            className={`inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${view === 'dashboard' ? 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]' : 'border-[#3a4943] bg-[#212b27] text-[#aeb9b3]'}`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" /> Tổng quan
          </button>
          <button
            type="button"
            onClick={() => navigateWorkspace('reader')}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium ${view === 'reader' ? 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]' : 'border-[#3a4943] bg-[#212b27] text-[#aeb9b3]'}`}
          >
            <Glasses className="h-3.5 w-3.5" /> Đọc
          </button>
          <button
            type="button"
            onClick={() => navigateWorkspace('collaboration')}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium ${view === 'collaboration' ? 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]' : 'border-[#3a4943] bg-[#212b27] text-[#aeb9b3]'}`}
          >
            <UsersRound className="h-3.5 w-3.5" /> Cộng tác
          </button>
          <button
            type="button"
            onClick={goToLibrary}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium ${view === 'library' ? 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]' : 'border-[#3a4943] bg-[#212b27] text-[#aeb9b3]'}`}
          >
            <Library className="h-3.5 w-3.5" /> Thư viện
          </button>
          <button
            type="button"
            disabled={!selectedChapterId}
            onClick={() => selectedChapterId && openEditor(selectedChapterId)}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium disabled:opacity-35 ${view === 'editor' ? 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]' : 'border-[#3a4943] bg-[#212b27] text-[#aeb9b3]'}`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Biên tập
          </button>
        </div>}

        {view === 'reader' ? (
          <PublicReader isAuthenticated onBack={goToLibrary} />
        ) : view === 'editor' && selectedChapterId ? (
          <BilingualEditor chapterId={selectedChapterId} onOpenChapter={openEditor} onBack={goToLibrary} />
        ) : view === 'collaboration' ? (
          <CollaborationDashboard onOpenEditor={openEditor} onNotify={notify} />
        ) : view === 'dashboard' ? (
          <WorkspaceDashboard user={user} onOpenEditor={openEditor} onOpenReader={() => navigateWorkspace('reader')} />
        ) : (
          <NovelLibrary onOpenEditor={openEditor} onNotify={notify} />
        )}
      </div>
    </div>
  );
}
