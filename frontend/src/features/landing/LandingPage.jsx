import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Languages,
  Layers,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

const HERO_SEGMENTS = [
  { id: '#1', term: 'Tiêu Viêm', source: '萧炎 đứng trước bia đá', status: 'Hoàn tất', words: 14 },
  { id: '#2', term: 'Đấu Chi Khí', source: '斗之气 chỉ còn ba đoạn', status: 'Glossary', words: 12 },
  { id: '#3', term: 'Dược Lão', source: '药老 truyền âm từ nhẫn', status: 'Đã lưu', words: 16 },
];

const WORKSPACE_CHAPTERS = [
  {
    code: 'C1',
    title: 'Thiên tài sa sút',
    meta: '18 đoạn · 1.420 từ',
    status: 'Đã duyệt',
    progress: '100%',
    noteKind: 'Đạt chuẩn QA',
    noteMsg: 'Không còn đoạn trống, khớp 100% từ điển nhân vật.',
    preview: 'Thiếu niên cúi đầu nhìn bàn tay, chậm rãi siết chặt ngón tay lại. Từ thiên tài được ngưỡng mộ nay trở thành đề tài bàn tán của tộc nhân.',
  },
  {
    code: 'C2',
    title: 'Đấu chi khí tam đoạn',
    meta: '16 đoạn · 1 lỗi QA',
    status: 'Cần sửa',
    progress: '88%',
    noteKind: 'Sai thuật ngữ',
    noteMsg: 'Từ gốc “纳兰嫣然” cần dịch chuẩn thành “Nạp Lan Yên Nhiên”.',
    preview: 'Nạp Lan tiểu thư cũng chính vào ngày hôm ấy dẫn theo cường giả Vân Lam Tông bước vào đại sảnh Tiêu gia.',
  },
  {
    code: 'C3',
    title: 'Khách đến từ Gia Mã',
    meta: '21 đoạn · Tiên hiệp',
    status: 'Đã dịch',
    progress: '100%',
    noteKind: 'Chờ duyệt',
    noteMsg: 'Tất cả đoạn đã dịch bằng Gemini Batch và sẵn sàng duyệt.',
    preview: 'Ánh mắt vị trưởng lão ngồi trên cao khẽ dao động, trầm giọng hỏi lại câu chuyện ước định năm xưa giữa hai gia tộc.',
  },
  {
    code: 'C4',
    title: 'Tụ Khí Tán',
    meta: '14 đoạn · Đang chạy AI',
    status: 'Đang dịch',
    progress: '50%',
    noteKind: 'Dịch nền',
    noteMsg: 'Hệ thống đang lưu từng đoạn hoàn thành vào PostgreSQL.',
    preview: 'Cả đại sảnh lập tức rơi vào im lặng, mọi ánh nhìn đồng loạt đổ dồn về phía góc hành lang tối phía tây.',
  },
];

const FEATURE_CARDS = [
  {
    icon: Layers,
    title: 'Dịch bản thảo theo từng đoạn',
    description: 'Chia chương dài thành từng đoạn nhỏ giữ ngữ cảnh, tự đóng gói batch JSON và lưu ngay từng phần để tiếp tục nếu AI chạm hạn mức.',
    badge: 'Tiến độ 88% · +14 đoạn',
  },
  {
    icon: Search,
    title: 'Cố định từ điển truyện Glossary',
    description: 'Chỉ lọc và chèn nhân vật, địa danh, chiêu thức thực sự xuất hiện trong đoạn vào prompt Gemini để giữ tên riêng đồng nhất.',
    badge: '萧炎 → Tiêu Viêm · 云岚宗 → Vân Lam',
  },
  {
    icon: ShieldCheck,
    title: 'Chặn duyệt bản dịch khi còn lỗi',
    description: 'QA Engine phát hiện đoạn rỗng, câu quá ngắn, sót chữ Hán, lệch số liệu hoặc sai thuật ngữ trước khi cho phép Xuất bản.',
    badge: 'QA 3 lớp · Khóa lạc quan 409',
  },
  {
    icon: Sparkles,
    title: 'Lưu tuần tự và bảo vệ phiên',
    description: 'Hàng đợi lưu nối tiếp từng đoạn chống ghi đè, kết hợp giới hạn quota ngày và chế độ Hybrid cân bằng chi phí.',
    badge: 'Auto-save · Hybrid Quality Gate',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Ngôn ngữ dịch của NovelVerse',
    a: 'Hỗ trợ dịch trực tiếp tiếng Trung và tiếng Anh sang tiếng Việt theo 5 phong cách (Tự nhiên, Hiện đại, Cổ trang, Kiếm hiệp, Tiên hiệp) gắn kèm từ điển Glossary riêng từng truyện.',
  },
  {
    q: 'Công cụ QA kiểm tra những gì',
    a: 'Tự động phát hiện đoạn rỗng, bản dịch ngắn bất thường, sai thuật ngữ Glossary, sót cụm chữ Hán và lệch số liệu; chặn duyệt nếu còn lỗi ERROR bắt buộc.',
  },
  {
    q: 'Hàng đợi lưu bản dịch và cộng tác',
    a: 'Mỗi đoạn được xếp hàng lưu nối tiếp theo phiên bản updatedAt để phát hiện xung đột 409 khi nhiều thành viên sửa cùng một đoạn.',
  },
  {
    q: 'Phân quyền dự án tiểu thuyết',
    a: 'Hỗ trợ chế độ Riêng tư, Nội bộ nhóm (Editor / Reviewer / Viewer) và Công khai. Độc giả chỉ xem được chương ở trạng thái PUBLISHED mà không lộ nguyên tác.',
  },
  {
    q: 'Hạn mức và Local AI',
    a: 'Mọi đoạn đã dịch được lưu ngay vào PostgreSQL để tiếp tục dịch phần còn lại khi gặp giới hạn quota, hỗ trợ thêm chế độ Hybrid / Local AI qua worker Python.',
  },
];

export default function LandingPage({ onOpenAuth, onOpenReader }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState(1);
  const activeChapter = WORKSPACE_CHAPTERS[activeChapterIdx] || WORKSPACE_CHAPTERS[0];

  const navLinks = [
    { href: '#workspace', label: 'Trình biên tập' },
    { href: '#features', label: 'Kiểm soát QA' },
    { href: '#statement', label: 'Quy trình' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <div className="nv-landing nv-glass-bg min-h-screen text-[#e3e2da]">
      <a className="skip-link" href="#top">Chuyển đến nội dung chính</a>

      <header className="nv-glass-header fixed inset-x-0 top-0 z-40">
        <div className="wrap flex h-[72px] items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 text-base font-medium tracking-tight text-[#e3e2da]">
            <span className="mark" data-mark="stack" aria-hidden="true" />
            <span>NovelVerse AI</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm text-[#aeb9b3] md:flex" aria-label="Điều hướng chính">
            {navLinks.map((item) => (
              <a key={item.href} href={item.href} className="transition-colors hover:text-[#9fc7b8]">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={onOpenReader}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#9fc7b8]/35 bg-[#1f2725]/85 px-4 text-sm font-medium text-[#e3e2da] transition-colors hover:border-[#9fc7b8]"
            >
              Xem thư viện truyện
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#9fc7b8] px-4 text-sm font-semibold text-[#161c1a] transition-colors hover:bg-[#b5d6ca]"
            >
              Mở không gian dịch
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#3a4943] bg-[#1f2725] text-[#e3e2da] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#3a4943] bg-[#18201d] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-2 text-sm text-[#aeb9b3]" aria-label="Menu di động">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 hover:bg-[#212b27] hover:text-[#9fc7b8]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-4 grid gap-2">
              <button
                type="button"
                onClick={() => { setMobileMenuOpen(false); onOpenReader(); }}
                className="min-h-11 rounded-xl border border-[#9fc7b8]/35 bg-[#212b27] px-4 text-sm font-medium text-[#e3e2da]"
              >
                Xem thư viện truyện
              </button>
              <button
                type="button"
                onClick={() => { setMobileMenuOpen(false); onOpenAuth(); }}
                className="min-h-11 rounded-xl bg-[#9fc7b8] px-4 text-sm font-semibold text-[#161c1a]"
              >
                Mở không gian dịch
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="pt-[72px]">
        <section className="relative overflow-hidden py-16 sm:py-24" aria-labelledby="hero-h">
          <div className="nv-aurora" aria-hidden="true" />
          <div className="wrap relative text-center">
            <a
              href="#workspace"
              className="inline-flex items-center gap-2 rounded-full border border-[#9fc7b8]/30 bg-[#1f2725]/85 px-4 py-1.5 text-xs font-medium text-[#9fc7b8] backdrop-blur"
            >
              <span className="nv-live-dot" aria-hidden="true" />
              <Languages className="h-3.5 w-3.5" />
              <span>3 ngôn ngữ · Glossary &amp; QA 3 lớp</span>
            </a>

            <h1 id="hero-h" className="mx-auto mt-6 max-w-4xl text-4xl font-medium tracking-tight text-[#e3e2da] sm:text-6xl">
              NovelVerse AI — dịch và biên tập tiểu thuyết
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#aeb9b3] sm:text-lg">
              Tách đoạn tự động bằng Gemini, cố định tên riêng qua Glossary và kiểm tra QA 3 lớp trước khi duyệt chương xuất bản.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#9fc7b8] px-6 text-sm font-semibold text-[#161c1a] shadow-lg transition-colors hover:bg-[#b5d6ca]"
              >
                <span>Mở không gian dịch</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenReader}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#9fc7b8]/35 bg-[#1f2725]/85 px-6 text-sm font-medium text-[#e3e2da] backdrop-blur transition-colors hover:border-[#9fc7b8]"
              >
                <BookOpen className="h-4 w-4 text-[#9fc7b8]" />
                <span>Xem thư viện truyện</span>
              </button>
            </div>

            <div className="mx-auto mt-12 max-w-4xl rounded-3xl border border-[#9fc7b8]/25 bg-gradient-to-br from-[#25362f] via-[#1d2925] to-[#18201d] p-4 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.8)] sm:p-6">
              <div className="rounded-2xl border border-[#9fc7b8]/25 bg-[#18201d]/95 text-left backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-[#3a4943] px-4 py-3 text-xs text-[#aeb9b3]">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-300/75" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/75" />
                    <span className="ml-2 text-[#e3e2da]">Chương 1 / <strong className="font-medium">Thiên tài sa sút</strong></span>
                  </div>
                  <span className="hidden rounded-lg border border-[#3a4943] bg-[#212b27] px-2.5 py-1 text-[11px] text-[#9fc7b8] sm:inline">
                    QA đạt · 18/18
                  </span>
                </div>
                <div className="divide-y divide-[#2f3c37]">
                  {HERO_SEGMENTS.map((seg) => (
                    <div key={seg.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3.5 text-xs sm:grid-cols-[44px_150px_1fr_92px_48px] sm:text-sm">
                      <span className="flex h-7 w-9 items-center justify-center rounded-lg border border-[#3a4943] bg-[#212b27] font-mono text-xs text-[#e3e2da]">
                        {seg.id}
                      </span>
                      <span className="font-medium text-[#e3e2da]">{seg.term}</span>
                      <span className="hidden truncate text-[#aeb9b3] sm:block">{seg.source}</span>
                      <span className="rounded-md border border-[#9fc7b8]/30 bg-[#1f352d] px-2 py-0.5 text-center text-xs text-[#9fc7b8]">
                        {seg.status}
                      </span>
                      <span className="hidden text-right font-mono text-xs text-[#aeb9b3] sm:block">{seg.words}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#3a4943]/60 py-16 sm:py-24" id="workspace" aria-labelledby="workspace-h">
          <div className="wrap">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <h2 id="workspace-h" className="text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-4xl lg:col-span-5">
                Trình biên tập bản dịch NovelVerse AI
              </h2>
              <p className="text-base leading-7 text-[#aeb9b3] lg:col-span-6 lg:col-start-7">
                Quản lý trạng thái từng chương trong bộ tiểu thuyết, đối chiếu bản gốc và xử lý cảnh báo QA ngay tại đoạn cần sửa.
              </p>
            </div>

            <div className="nv-glass-panel mt-10 grid overflow-hidden rounded-3xl lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="border-b border-[#3a4943] lg:border-b-0 lg:border-r">
                <div className="flex items-center justify-between border-b border-[#3a4943] bg-[#212b27] px-4 py-3 text-xs text-[#aeb9b3]">
                  <span>Chương / Đấu Phá</span>
                  <span className="rounded-md border border-[#3a4943] bg-[#18201d] px-2 py-0.5 font-mono text-[11px]">Chọn để xem</span>
                </div>
                <div className="divide-y divide-[#2f3c37]">
                  {WORKSPACE_CHAPTERS.map((chap, idx) => {
                    const selected = idx === activeChapterIdx;
                    return (
                      <button
                        key={chap.code}
                        type="button"
                        onClick={() => setActiveChapterIdx(idx)}
                        className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                          selected ? 'bg-[#212b27]' : 'hover:bg-[#1e2824]'
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3a4943] bg-[#18201d] font-mono text-xs text-[#9fc7b8]">
                          {chap.code}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#e3e2da]">{chap.title}</p>
                          <p className="truncate text-xs text-[#aeb9b3]">{chap.meta}</p>
                        </div>
                        <div className="text-right text-xs">
                          <span className="flex items-center justify-end gap-1.5 font-medium text-[#9fc7b8]">
                            {chap.status === 'Đang dịch' && <span className="nv-live-dot" aria-hidden="true" />}
                            {chap.status}
                          </span>
                          <span className="font-mono text-[11px] text-[#aeb9b3]">{chap.progress}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between bg-[#1d2522] p-5 sm:p-7">
                <div>
                  <p className="text-xs font-medium text-[#9fc7b8]">
                    {activeChapter.code} · {activeChapter.title}
                  </p>
                  <h3 className="mt-1.5 text-xl font-medium text-[#e3e2da]">Đối chiếu song ngữ</h3>
                  <p className="mt-4 rounded-2xl border border-[#3a4943] bg-[#18201d] p-4 text-sm leading-7 text-[#e3e2da]">
                    {activeChapter.preview}
                  </p>
                </div>

                <aside className="mt-5 rounded-2xl border border-[#9fc7b8]/30 bg-[#212b27] p-4" aria-live="polite">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#9fc7b8]">
                    <span className="h-2 w-2 rounded-full bg-[#9fc7b8]" />
                    <span>{activeChapter.noteKind}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#e3e2da]">{activeChapter.noteMsg}</p>
                </aside>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#3a4943]/60 py-16 sm:py-24" id="features" aria-labelledby="features-h">
          <div className="wrap">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-3xl">
                <h2 id="features-h" className="text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-4xl">
                  Kiểm soát QA bản dịch NovelVerse.
                </h2>
                <p className="mt-2 text-base text-[#aeb9b3]">
                  Dịch từng đoạn, chuẩn tên riêng và tự rà lỗi trước khi duyệt.
                </p>
              </div>
              <a href="#statement" className="text-sm font-medium text-[#9fc7b8] hover:underline">
                Xem quy trình →
              </a>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {FEATURE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <article
                    key={card.title}
                    className="nv-glass-card flex flex-col justify-between rounded-3xl p-6"
                  >
                    <div>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#3a4943] bg-[#18201d] text-[#9fc7b8]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-5 text-xl font-medium text-[#e3e2da]">{card.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-[#aeb9b3]">{card.description}</p>
                    </div>
                    <div className="mt-6 rounded-xl border border-[#3a4943] bg-[#18201d] px-3.5 py-2.5 font-mono text-xs text-[#9fc7b8]">
                      {card.badge}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-[#9fc7b8]/15 py-16 sm:py-24" id="statement" aria-label="Quy trình 4 bước">
          <div className="wrap">
            <div className="nv-glass-panel rounded-3xl p-7 sm:p-10">
            <p className="text-xs font-medium uppercase tracking-wider text-[#9fc7b8]">Quy trình bốn bước</p>
            <p className="mt-4 max-w-4xl text-2xl font-normal leading-snug text-[#e3e2da] sm:text-4xl">
              Mỗi chương tiểu thuyết đi qua 4 bước rõ ràng: chia đoạn giữ ngữ cảnh, dịch theo thuật ngữ cố định,{' '}
              <strong className="font-semibold text-[#9fc7b8]">kiểm tra QA ba lớp</strong> và khóa duyệt trước khi xuất bản.
            </p>

            <dl className="mt-10 grid gap-6 sm:grid-cols-3">
              <div className="border-t border-[#9fc7b8]/30 pt-4">
                <dt className="text-xs text-[#aeb9b3]">Ngôn ngữ xử lý</dt>
                <dd className="mt-2 text-2xl font-medium text-[#e3e2da]">Trung · Anh · Việt</dd>
              </div>
              <div className="border-t border-[#9fc7b8]/30 pt-4">
                <dt className="text-xs text-[#aeb9b3]">Kiểm tra tự động</dt>
                <dd className="mt-2 text-2xl font-medium text-[#e3e2da]">Rỗng · Ngắn · Glossary</dd>
              </div>
              <div className="border-t border-[#9fc7b8]/30 pt-4">
                <dt className="text-xs text-[#aeb9b3]">Cơ chế bảo vệ</dt>
                <dd className="mt-2 text-2xl font-medium text-[#e3e2da]">Quota ngày · Khóa 409</dd>
              </div>
            </dl>
            </div>
          </div>
        </section>

        <section className="border-t border-[#3a4943]/60 py-16 sm:py-24" id="faq" aria-labelledby="faq-h">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 id="faq-h" className="text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-4xl">
                FAQ về bản dịch NovelVerse AI
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#aeb9b3]">
                Giải đáp nhanh về ngôn ngữ, hạn mức AI và cơ chế kiểm duyệt chương.
              </p>
              <div className="nv-glass-card mt-6 rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#e3e2da]">
                  <span>Tiêu chuẩn xuất bản</span>
                  <span className="text-[#9fc7b8]">3 / 3 đạt</span>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm text-[#aeb9b3]">
                  {['Tách đoạn giữ ngữ cảnh', 'Khớp thuật ngữ Glossary', 'Không còn lỗi QA ERROR'].map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9fc7b8]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="divide-y divide-[#9fc7b8]/20 border-t border-[#9fc7b8]/25 lg:col-span-6 lg:col-start-7">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q} className="py-5">
                  <h3 className="text-base font-medium text-[#e3e2da]">{item.q}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-[#aeb9b3]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#9fc7b8]/20 bg-[#141c19]/80 py-16 backdrop-blur-xl" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="flex flex-col justify-between gap-6 border-b border-[#3a4943] pb-12 sm:flex-row sm:items-end">
            <div>
              <h2 id="close-h" className="text-3xl font-medium tracking-tight text-[#e3e2da] sm:text-5xl">
                Biên tập bản dịch chuẩn xác
              </h2>
              <p className="mt-3 text-base text-[#aeb9b3]">
                Quản lý tiểu thuyết, từ điển Glossary và kiểm tra QA trên một màn hình.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-[#9fc7b8] px-6 text-sm font-semibold text-[#161c1a] hover:bg-[#b5d6ca]"
            >
              <span>Mở không gian dịch</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <a href="#top" className="inline-flex items-center gap-2.5 text-base font-medium text-[#e3e2da]">
                <span className="mark" data-mark="stack" aria-hidden="true" />
                <span>NovelVerse AI</span>
              </a>
              <p className="mt-3 max-w-sm text-sm text-[#aeb9b3]">
                Công cụ dịch và biên tập tiểu thuyết song ngữ đa người dùng.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-[#e3e2da]">Biên tập</h3>
              <ul className="mt-3 space-y-2 text-sm text-[#aeb9b3]">
                <li><a href="#workspace" className="transition-colors hover:text-[#9fc7b8]">Trình biên tập</a></li>
                <li><a href="#features" className="transition-colors hover:text-[#9fc7b8]">Kiểm tra QA</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-medium text-[#e3e2da]">Quy trình</h3>
              <ul className="mt-3 space-y-2 text-sm text-[#aeb9b3]">
                <li><a href="#statement" className="transition-colors hover:text-[#9fc7b8]">4 bước dịch</a></li>
                <li><a href="#faq" className="transition-colors hover:text-[#9fc7b8]">Hạn mức AI</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-medium text-[#e3e2da]">Liên hệ</h3>
              <ul className="mt-3 space-y-2 text-sm text-[#aeb9b3]">
                <li><a href="#top" className="transition-colors hover:text-[#9fc7b8]">Đầu trang</a></li>
                <li><a href="mailto:support@novelverse.example" className="transition-colors hover:text-[#9fc7b8]">Email hỗ trợ</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-[#3a4943] pt-6 text-xs text-[#aeb9b3]">
            &copy; 2026 NovelVerse AI · Đồ án Chuyên ngành CNTT
          </div>
        </div>
      </footer>
    </div>
  );
}
