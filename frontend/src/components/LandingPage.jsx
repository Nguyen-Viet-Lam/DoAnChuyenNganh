import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

const PAINTERLY_PARAMS = JSON.stringify({
  drift: 0,
  blur: 1,
  brush: 0.35,
  slope: 0,
  hillY: 0.22,
  horizon: 0.56,
});

const FAQ_ITEMS = [
  {
    q: 'Ngôn ngữ dịch của NovelVerse',
    a: 'Dịch trực tiếp tiếng Trung và tiếng Anh sang tiếng Việt theo từ điển riêng.',
  },
  {
    q: 'Công cụ QA cho bản dịch',
    a: 'Khóa duyệt khi còn đoạn trống, bản dịch quá ngắn hoặc sai tên Glossary.',
  },
  {
    q: 'Hàng đợi lưu bản dịch',
    a: 'Hàng đợi lưu nối tiếp từng đoạn và tự lưu nháp trước khi gọi AI.',
  },
  {
    q: 'Phân quyền dự án tiểu thuyết',
    a: 'Chỉ người tạo truyện hoặc quản trị viên được sửa nội dung và duyệt chương.',
  },
  {
    q: 'Hạn mức dịch tiểu thuyết AI',
    a: 'Mọi đoạn đã dịch được lưu vào PostgreSQL để bạn dịch tiếp sau.',
  },
];

export default function LandingPage({ onOpenAuth, onOpenReader }) {
  useEffect(() => {
    const refreshKit = () => window.__novelverseLandingKit?.refresh();
    if (window.__novelverseLandingKit) refreshKit();
    else window.addEventListener('novelverse:kit-ready', refreshKit, { once: true });

    const updateNavCurrent = () => {
      const ids = ['workspace', 'features', 'statement', 'faq'];
      const links = Array.from(document.querySelectorAll('header.nav .nav__link'));
      let currentId = 'workspace';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.45) currentId = id;
      }
      links.forEach((link) => {
        const match = link.getAttribute('href') === `#${currentId}`;
        link.classList.toggle('is-current', match);
        if (match) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    updateNavCurrent();
    window.addEventListener('scroll', updateNavCurrent, { passive: true });
    return () => {
      window.removeEventListener('novelverse:kit-ready', refreshKit);
      window.removeEventListener('scroll', updateNavCurrent);
    };
  }, []);

  return (
    <>
      <header className="nav nav--centre">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">Chuyển đến nội dung chính</a>
          <a className="nav__logo" href="#top">
            <span className="mark" data-mark="stack" aria-hidden="true" />
            NovelVerse AI
          </a>

          <nav className="nav__links" aria-label="Điều hướng chính">
            <div className="nav__item"><a className="nav__link" href="#workspace">Trình biên tập</a></div>
            <div className="nav__item"><a className="nav__link" href="#features">Kiểm soát QA</a></div>
            <div className="nav__item"><a className="nav__link" href="#statement">Quy trình</a></div>
            <div className="nav__item"><a className="nav__link" href="#faq">FAQ</a></div>
          </nav>

          <div className="nav__actions">
            <button type="button" className="btn btn--secondary" onClick={onOpenReader}>
              Xem thư viện truyện
            </button>
            <button type="button" className="btn btn--primary" onClick={onOpenAuth}>
              Mở không gian dịch
            </button>
          </div>

          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Mở menu điều hướng">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        {/* HERO: centred (dealt hero) */}
        <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__c">
                <a className="pill" href="#workspace">
                  <span>3 ngôn ngữ · QA 3 lớp</span>
                </a>
                <h1 id="hero-h">NovelVerse AI — dịch và biên tập tiểu thuyết</h1>
                <p className="hero__lead">
                  Tách đoạn tự động bằng Gemini, cố định tên riêng qua Glossary và kiểm tra QA 3 lớp trước khi duyệt chương.
                </p>
                <div className="btn-row">
                  <button type="button" className="btn btn--primary" onClick={onOpenAuth}>
                    Mở không gian dịch
                    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
                      <path className="m-arrow__stem" d="M1 6h8" />
                      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
                    </svg>
                  </button>
                  <button type="button" className="btn btn--secondary" onClick={onOpenReader}>Xem thư viện truyện</button>
                </div>
              </div>

              <div
                className="hero__window"
                data-fx="painterly-landscape"
                data-fx-seed="11"
                data-fx-params={PAINTERLY_PARAMS}
                data-visual="hero-editor"
                role="img"
                aria-label="Cửa sổ trình biên tập song ngữ NovelVerse AI đối chiếu bản gốc tiếng Trung và bản dịch tiếng Việt"
              >
                <div className="ly-piece ui ui-panel ui-win nv-ui-dark" aria-hidden="true">
                  <div className="ui-win__bar">
                    <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
                    <span className="ui-win__crumb">Chương 1 <i>/</i> <b>Thiên tài sa sút</b></span>
                    <span className="ui-spacer" />
                    <span className="ui-meta">QA đạt · 18/18</span>
                  </div>
                  <div className="ui-win__body" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
                    <div className="ui-win__main">
                      <div className="ui-win__cols">
                        <span>Đoạn</span><span>Nguyên tác &amp; Bản dịch</span><span>Trạng thái</span><span>Từ</span>
                      </div>
                      <ul className="ui-win__rows">
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">#1</span>
                          <span className="ui-win__who">Tiêu Viêm</span>
                          <span className="ui-win__sub">萧炎 đứng trước bia</span>
                          <span className="ui-win__st is-done" data-st>Hoàn tất</span>
                          <span className="ui-win__age">14</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">#2</span>
                          <span className="ui-win__who">Đấu Chi Khí</span>
                          <span className="ui-win__sub">斗之气 chỉ còn ba đoạn</span>
                          <span className="ui-win__st is-done" data-st>Glossary</span>
                          <span className="ui-win__age">12</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">#3</span>
                          <span className="ui-win__who">Dược Lão</span>
                          <span className="ui-win__sub">药老 truyền âm từ nhẫn</span>
                          <span className="ui-win__st" data-st>Đã lưu</span>
                          <span className="ui-win__age">16</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* WORKSPACE APP-FRAME: list + open chapter pane */}
        <section className="section" id="workspace" aria-labelledby="workspace-h">
          <div className="wrap">
            <div className="grid">
              <h2 id="workspace-h" className="span-5">Trình biên tập bản dịch NovelVerse AI</h2>
              <div className="span-6 start-7">
                <p>
                  Quản lý trạng thái từng chương trong bộ tiểu thuyết, đối chiếu bản gốc và xử lý cảnh báo QA ngay tại đoạn cần sửa.
                </p>
                <p><a className="link" href="#features">Xem tính năng kiểm tra</a></p>
              </div>
            </div>

            <div
              className="ui app fill nv-ui-dark"
              data-visual="app-frame"
              role="img"
              aria-label="Giao diện quản lý chương bên trái và khung đối chiếu song ngữ kèm ghi chú QA bên phải"
              data-ui-pause-host
            >
              <div className="app__pane app__pane--list">
                <div
                  className="ui ui-panel ui-win"
                  data-open="Bản nháp"
                  data-work="Đang dịch"
                  data-done="Đã duyệt"
                >
                  <div className="ui-win__bar">
                    <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
                    <span className="ui-win__crumb">Chương <i>/</i> <b>Đấu Phá</b></span>
                    <span className="ui-spacer" />
                    <span className="ui-win__search" aria-hidden="true">
                      <svg className="ui-icon" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
                      <span className="ui-win__ph">Tìm</span>
                      <span className="ui-kbd">/</span>
                    </span>
                  </div>
                  <div className="ui-win__body">
                    <nav className="ui-win__side" aria-hidden="true">
                      <span className="ui-win__nav is-on">Tất cả<em>12</em></span>
                      <span className="ui-win__nav">Cần QA<em>2</em></span>
                      <span className="ui-win__nav">Đã duyệt<em>8</em></span>
                      <span className="ui-win__nav">Bản nháp<em>2</em></span>
                      <span className="ui-win__label">Thuật ngữ</span>
                      <span className="ui-win__nav"><span className="ui-win__hash">#</span>Nhân vật</span>
                      <span className="ui-win__nav"><span className="ui-win__hash">#</span>Cảnh giới</span>
                    </nav>
                    <div className="ui-win__main">
                      <div className="ui-win__cols" aria-hidden="true">
                        <span>Chương</span><span>Tình trạng</span><span>QA</span><span>Tiến độ</span>
                      </div>
                      <ul className="ui-win__rows">
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C1</span>
                          <span className="ui-win__who">Thiên tài sa sút</span>
                          <span className="ui-win__sub">18 đoạn · 1.420 từ</span>
                          <span className="ui-win__st is-done" data-st>Đã duyệt</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C2</span>
                          <span className="ui-win__who">Đấu chi khí tam đoạn</span>
                          <span className="ui-win__sub">16 đoạn · 1 lỗi QA</span>
                          <span className="ui-win__st is-you" data-st>Cần sửa</span>
                          <span className="ui-win__age">88%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C3</span>
                          <span className="ui-win__who">Khách đến từ Gia Mã</span>
                          <span className="ui-win__sub">21 đoạn · Tiên hiệp</span>
                          <span className="ui-win__st" data-st>Đã dịch</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C4</span>
                          <span className="ui-win__who">Vân Lam Tông</span>
                          <span className="ui-win__sub">19 đoạn · Chờ soát</span>
                          <span className="ui-win__st" data-st>Đã dịch</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C5</span>
                          <span className="ui-win__who">Tụ Khí Tán</span>
                          <span className="ui-win__sub">14 đoạn · Đang chạy AI</span>
                          <span className="ui-win__st" data-st>Đang dịch</span>
                          <span className="ui-win__age">50%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C6</span>
                          <span className="ui-win__who">Luyện dược sư</span>
                          <span className="ui-win__sub">22 đoạn · Bản gốc ZH</span>
                          <span className="ui-win__st" data-st>Bản nháp</span>
                          <span className="ui-win__age">0%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C7</span>
                          <span className="ui-win__who">Hưu thư</span>
                          <span className="ui-win__sub">24 đoạn · 1.980 từ</span>
                          <span className="ui-win__st is-done" data-st>Đã duyệt</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C8</span>
                          <span className="ui-win__who">Ước hẹn ba năm</span>
                          <span className="ui-win__sub">20 đoạn · 1.650 từ</span>
                          <span className="ui-win__st is-done" data-st>Đã duyệt</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                        <li className="ui-win__row" data-row>
                          <span className="ui-avatar nv-avatar-chip">C9</span>
                          <span className="ui-win__who">Dược Trần thức tỉnh</span>
                          <span className="ui-win__sub">17 đoạn · 1.490 từ</span>
                          <span className="ui-win__st is-done" data-st>Đã duyệt</span>
                          <span className="ui-win__age">100%</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="app__pane app__pane--open" data-ui-loop>
                  <div className="ui ui-doc">
                  <article className="ui-doc__page">
                    <div className="ui-doc__label">Chương 2 · Đấu chi khí tam đoạn · Đoạn #4</div>
                    <div className="ui-doc__title">Đối chiếu song ngữ</div>
                    <div className="ui-doc__text">
                      Thiếu niên cúi đầu nhìn bàn tay, chậm rãi siết chặt ngón tay lại. Từ thiên tài được ngưỡng mộ nay biến thành phế vật trong mắt tộc nhân.
                    </div>
                    <div className="ui-doc__text">
                      <mark
                        className="ui-doc__mark is-on"
                        data-kind="Sai thuật ngữ"
                        data-msg="Từ gốc “纳兰嫣然” cần dịch chuẩn thành “Nạp Lan Yên Nhiên”."
                        data-where="Đoạn #5 · Glossary Nhân vật"
                      >
                        Nạp Lan tiểu thư
                      </mark>{' '}
                      cũng chính vào ngày hôm ấy dẫn theo cường giả Vân Lam Tông bước vào đại sảnh Tiêu gia.
                    </div>
                    <div className="ui-doc__text">
                      Ánh mắt vị trưởng lão ngồi trên cao khẽ dao động, trầm giọng hỏi lại câu chuyện ước định năm xưa giữa hai gia tộc.
                    </div>
                    <div className="ui-doc__text">
                      Cả đại sảnh lập tức rơi vào im lặng, mọi ánh nhìn đồng loạt đổ dồn về phía góc hành lang tối phía tây.
                    </div>
                  </article>
                  <aside className="ui-doc__note ui-panel is-on" aria-live="polite">
                    <div className="ui-doc__kind">
                      <span className="ui-doc__dot" />
                      <span data-doc-kind>Sai thuật ngữ</span>
                    </div>
                    <div className="ui-doc__msg" data-doc-msg>
                      Từ gốc “纳兰嫣然” cần dịch chuẩn thành “Nạp Lan Yên Nhiên”.
                    </div>
                    <div className="ui-doc__where" data-doc-where>Đoạn #5 · Glossary Nhân vật</div>
                  </aside>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES 2x2 (.g2, painterly-landscape cards) */}
        <section className="section g2" id="features" aria-labelledby="features-h">
          <div className="wrap">
            <div className="group">
              <div className="section-head section-head--row">
                <h2 id="features-h">
                  Kiểm soát QA bản dịch NovelVerse. <span className="muted">Dịch từng đoạn, chuẩn tên riêng và tự rà lỗi trước khi duyệt.</span>
                </h2>
                <a className="link" href="#statement">Xem quy trình</a>
              </div>

              <div className="grid">
                <article className="card card--row span-6">
                  <h3>Dịch bản thảo theo từng đoạn</h3>
                  <p>Chia chương dài thành từng đoạn nhỏ giữ ngữ cảnh, lưu kết quả ngay để tiếp tục nếu AI chạm hạn mức.</p>
                  <div className="panel panel--flush" data-fx="painterly-landscape" data-fx-seed="21" data-fx-params={PAINTERLY_PARAMS}>
                    <div className="stage stage--fade-b">
                      <div className="at-rise fit to-edge" style={{ '--fit-max': '380px', '--ax': 'max(24px, 50% - 190px)', '--ay': '36px' }} data-ui-loop>
                  <div className="ui ui-panel ui-stat nv-ui-light" data-from="62" data-to="88" data-suffix="%">
                          <div className="ui-stat__head">
                            <div className="ui-stat__top">
                              <span className="ui-stat__label">Tiến độ hoàn thành chương</span>
                              <span className="ui-stat__range">Chương 2</span>
                            </div>
                            <div className="ui-stat__line">
                              <span className="ui-stat__num" data-stat-num>88%</span>
                              <span className="ui-chip ui-chip--plain ui-stat__delta">+14 đoạn</span>
                              <span className="ui-stat__sub">đoạn rỗng tính 0%</span>
                            </div>
                          </div>
                          <div className="ui-stat__chart">
                            <svg className="ui-stat__svg" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
                              <path className="ui-stat__grid" d="M0 30.5H400M0 60.5H400M0 90.5H400" />
                              <g className="ui-stat__bars">
                                <rect rx="3" x="0" y="65" width="21" height="55" />
                                <rect rx="3" x="29" y="54" width="21" height="66" />
                                <rect rx="3" x="58" y="48" width="21" height="72" />
                                <rect rx="3" x="87" y="42" width="21" height="78" />
                                <rect rx="3" x="117" y="36" width="21" height="84" />
                                <rect rx="3" x="146" y="31" width="21" height="89" />
                                <rect rx="3" x="175" y="25" width="21" height="95" />
                                <rect rx="3" x="204" y="20" width="21" height="100" />
                                <rect rx="3" x="233" y="16" width="21" height="104" />
                              </g>
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>

                <article className="card card--row span-6">
                  <h3>Cố định từ điển truyện Glossary</h3>
                  <p>Tiêm danh sách nhân vật, địa danh và chiêu thức vào prompt Gemini để giữ tên riêng đồng nhất.</p>
                  <div className="panel panel--flush" data-fx="painterly-landscape" data-fx-seed="22" data-fx-params={PAINTERLY_PARAMS}>
                    <div className="stage stage--fade-b">
                      <div className="at-rise fit to-edge" style={{ '--fit-max': '380px', '--ax': 'max(24px, 50% - 190px)', '--ay': '30px', '--ay-sm': '16px' }}>
                  <div className="ui ui-panel ui-search nv-ui-light">
                          <div className="ui-search__field">
                            <svg className="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
                            <span className="ui-search__q"><span data-search-q>Tiêu Viêm</span><i className="ui-search__caret" /></span>
                            <kbd className="ui-search__kbd">Ctrl K</kbd>
                          </div>
                          <div className="ui-search__group">Từ điển thuật ngữ</div>
                          <ul className="ui-search__list" data-search-list>
                            <li className="ui-search__row is-sel">
                              <span className="ui-search__t"><b>萧炎</b> → Tiêu Viêm</span>
                              <span className="ui-search__m">Nhân vật</span>
                            </li>
                            <li className="ui-search__row">
                              <span className="ui-search__t"><b>云岚宗</b> → Vân Lam</span>
                              <span className="ui-search__m">Địa danh</span>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </div>

            <div className="grid">
              <article className="card card--row span-6">
                <h3>Chặn duyệt bản dịch khi còn lỗi</h3>
                <p>Phát hiện đoạn rỗng, câu quá ngắn, sai thuật ngữ và nhảy tới ô lỗi.</p>
                <div className="panel panel--flush" data-fx="painterly-landscape" data-fx-seed="23" data-fx-params={PAINTERLY_PARAMS}>
                  <div className="stage">
                    <div className="at-rise fit" style={{ '--fit-max': '360px', '--ax': 'max(24px, 50% - 180px)', '--ay': '32px', '--ay-sm': '22px' }}>
                <div className="ui ui-panel ui-checks nv-ui-light">
                        <div className="ui-checks__head">
                          <div className="ui-title">Bộ lọc Translation QA</div>
                          <span className="ui-spacer" />
                          <div className="ui-meta" data-checks-count>2 / 2 đạt</div>
                        </div>
                        <div className="ui-checks__bar"><i data-checks-bar style={{ '--k': 1 }} /></div>
                        <ul className="ui-checks__list">
                          <li className="ui-check is-done">
                            <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                            <span className="ui-check__label">Không còn đoạn trống</span>
                          </li>
                          <li className="ui-check is-done">
                            <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                            <span className="ui-check__label">Khớp từ điển Glossary</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              <article className="card card--row span-6">
                <h3>Lưu tuần tự và bảo vệ bản dịch</h3>
                <p>Hàng đợi ngăn ghi đè khi gõ nhanh và kiểm tra quota AI trước khi dịch lại.</p>
                <div className="panel panel--flush" data-fx="painterly-landscape" data-fx-seed="24" data-fx-params={PAINTERLY_PARAMS}>
                  <div className="stage">
                    <div className="at-right fit" style={{ '--fit-max': '360px', '--ax': '24px', '--ay': '32px', '--ay-sm': '12px' }}>
                <div className="ui ui-panel ui-toggles nv-ui-light">
                        <div className="ui-head">
                          <div className="ui-title">Bảo vệ phiên biên tập</div>
                          <span className="ui-spacer" />
                          <div className="ui-meta" data-tg-count>2 / 2 bật</div>
                        </div>
                        <ul className="ui-toggles__list">
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">Hàng đợi Auto-save</span>
                              <span className="ui-tg__sub">Lưu nối tiếp theo từng đoạn</span>
                            </span>
                            <span className="ui-switch is-on" aria-hidden="true"><i /></span>
                          </li>
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">Kiểm tra quota AI</span>
                              <span className="ui-tg__sub">Giới hạn lượt gọi theo ngày</span>
                            </span>
                            <span className="ui-switch is-on" aria-hidden="true"><i /></span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* MOMENT SECTION: word-highlight + supporting facts ledger */}
        <section className="section statement" id="statement" data-moment="word-highlight" aria-label="Quy trình 4 bước">
          <div className="wrap">
            <p className="t-label">Quy trình bốn bước</p>
            <p className="mo-wh__text">
              Mỗi chương tiểu thuyết đi qua 4 bước rõ ràng: chia đoạn giữ ngữ cảnh, dịch theo thuật ngữ cố định,{' '}
              <strong>kiểm tra QA ba lớp</strong> và khóa duyệt trước khi xuất bản.
            </p>
            <dl className="nv-metrics">
              <div className="nv-metric">
                <dt>Ngôn ngữ xử lý</dt>
                <dd>Trung · Anh · Việt</dd>
              </div>
              <div className="nv-metric">
                <dt>Kiểm tra tự động</dt>
                <dd>Rỗng · Ngắn · Glossary</dd>
              </div>
              <div className="nv-metric">
                <dt>Giới hạn bảo vệ</dt>
                <dd>200 lượt AI / ngày</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* FAQ SECTION */}
        <section className="section" id="faq" aria-labelledby="faq-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5">
                <div className="section-head">
                  <h2 id="faq-h">FAQ về bản dịch NovelVerse AI</h2>
                  <p>Giải đáp nhanh về ngôn ngữ, hạn mức AI và cơ chế kiểm duyệt chương.</p>
                </div>
                <div className="ui ui-panel ui-checks nv-ui-dark nv-faq-card" role="img" aria-label="Tiêu chuẩn kiểm duyệt một chương">
                  <div className="ui-checks__head">
                    <div className="ui-title">Tiêu chuẩn xuất bản</div>
                    <span className="ui-spacer" />
                    <div className="ui-meta">3 / 3 đạt</div>
                  </div>
                  <div className="ui-checks__bar"><i style={{ '--k': 1 }} /></div>
                  <ul className="ui-checks__list">
                    <li className="ui-check is-done">
                      <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                      <span className="ui-check__label">Tách đoạn giữ ngữ cảnh</span>
                    </li>
                    <li className="ui-check is-done">
                      <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                      <span className="ui-check__label">Khớp thuật ngữ Glossary</span>
                    </li>
                    <li className="ui-check is-done">
                      <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                      <span className="ui-check__label">Không còn cảnh báo QA</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="span-6 start-7 faq">
                {FAQ_ITEMS.map((item) => (
                  <div className="faq__item" key={item.q}>
                    <h3>{item.q}</h3>
                    <p>{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        className="footer closing footer--statement"
        id="contact"
        aria-labelledby="close-h"
        style={{ '--action': 'var(--p-action)', '--action-ink': 'var(--p-action-ink)' }}
      >
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head--split">
              <div>
                <h2 id="close-h">Biên tập bản dịch chuẩn xác</h2>
                <p className="t-lead">Quản lý tiểu thuyết, từ điển Glossary và kiểm tra QA trên một màn hình.</p>
              </div>
              <button type="button" className="btn btn--primary" onClick={onOpenAuth}>
                Mở không gian dịch
                <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
                  <path className="m-arrow__stem" d="M1 6h8" />
                  <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
                </svg>
              </button>
            </div>
            <p className="close__word" aria-hidden="true">NovelVerse AI</p>
          </div>

          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-4">
                <a className="nav__logo" href="#top">
                  <span className="mark" data-mark="stack" aria-hidden="true" />
                  NovelVerse AI
                </a>
                <p className="footer__lede">Công cụ dịch và biên tập tiểu thuyết song ngữ.</p>
              </div>
              <div className="span-2 footer__col">
                <h3>Biên tập</h3>
                <ul>
                  <li><a href="#workspace">Trình biên tập</a></li>
                  <li><a href="#features">Kiểm tra QA</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Quy trình</h3>
                <ul>
                  <li><a href="#statement">4 bước dịch</a></li>
                  <li><a href="#faq">Hạn mức AI</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Ngôn ngữ</h3>
                <ul>
                  <li><a href="#faq">Trung · Việt</a></li>
                  <li><a href="#faq">Anh · Việt</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Liên hệ</h3>
                <ul>
                  <li><a href="#top">Đầu trang</a></li>
                  <li><a href="mailto:support@novelverse.example">Email hỗ trợ</a></li>
                </ul>
              </div>
            </div>
            <div className="footer__legal">
              <span>&copy; 2026 NovelVerse AI · Đồ án Chuyên ngành CNTT</span>
              <div className="socials" />
            </div>
          </div>
        </div>
      </footer>

      {createPortal(
        <nav className="actionbar" aria-label="Tác vụ nhanh">
          <button type="button" className="btn btn--primary" onClick={onOpenAuth}>
            Mở không gian dịch
          </button>
        </nav>,
        document.body
      )}
    </>
  );
}
