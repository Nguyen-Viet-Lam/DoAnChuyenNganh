export const ROLE_LABELS = {
  OWNER: 'Chủ dự án',
  EDITOR: 'Dịch giả',
  REVIEWER: 'Biên tập viên',
  VIEWER: 'Theo dõi',
  PUBLIC: 'Khách xem',
};

export const VISIBILITY_LABELS = {
  PRIVATE: 'Riêng tư',
  TEAM: 'Nội bộ nhóm',
  PUBLIC: 'Công khai',
};

export const CHAPTER_STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  TRANSLATING: 'Đang dịch',
  PARTIAL: 'Dịch một phần',
  TRANSLATED: 'Đã dịch',
  REVIEWED: 'Đã duyệt',
  FAILED: 'Lỗi',
  PUBLISHED: 'Đã xuất bản',
};

export const NOVEL_STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  ONGOING: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
};

export const TRANSLATION_PHASE_META = {
  EMPTY: { label: 'Chưa có chương', tone: 'muted' },
  NOT_STARTED: { label: 'Chưa bắt đầu dịch', tone: 'muted' },
  TRANSLATING: { label: 'Đang dịch', tone: 'live' },
  IN_PROGRESS: { label: 'Đang thực hiện', tone: 'info' },
  NEEDS_ATTENTION: { label: 'Cần xử lý lỗi', tone: 'warn' },
  REVIEWING: { label: 'Đã dịch xong · chờ duyệt', tone: 'info' },
  READY_TO_PUBLISH: { label: 'Đã duyệt · chờ xuất bản', tone: 'ok' },
  PUBLISHED: { label: 'Đã xuất bản toàn bộ', tone: 'ok' },
};

export const TRANSLATION_STYLE_LABELS = {
  natural: 'Tự nhiên',
  modern: 'Hiện đại',
  historical: 'Cổ trang',
  wuxia: 'Kiếm hiệp',
  xianxia: 'Tiên hiệp',
};

export const UI_INPUT_CLASS =
  'nv-glass-input min-h-11 w-full rounded-xl px-3.5 text-sm text-[#e3e2da] placeholder-[#aeb9b3]/60';
