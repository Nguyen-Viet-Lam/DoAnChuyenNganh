import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('NovelVerse render error', { error, componentStack: info.componentStack });
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#18201d] p-6 text-[#e3e2da]">
        <section className="w-full max-w-lg rounded-2xl border border-rose-400/25 bg-[#212b27] p-8 text-center shadow-2xl">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-400/10 text-rose-200">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold">Giao diện vừa gặp sự cố</h1>
          <p className="mt-2 text-sm leading-6 text-[#aeb9b3]">
            Bản nháp đã lưu trên máy chủ không bị mất. Hãy tải lại trang để tiếp tục làm việc.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#9fc7b8] px-5 text-sm font-semibold text-[#18201d] hover:bg-[#b8dacd]"
          >
            <RefreshCw className="h-4 w-4" /> Tải lại trang
          </button>
        </section>
      </main>
    );
  }
}
