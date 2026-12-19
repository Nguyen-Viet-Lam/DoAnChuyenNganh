// Tầng Entity: chuẩn hóa bảng/model tương ứng Prisma Schema và các hàm tạo cấu trúc dữ liệu miền
const enums = require('./enums');

const ENTITY_TABLES = Object.freeze({
  User: 'users',
  EmailOtp: 'email_otps',
  Genre: 'genres',
  Novel: 'novels',
  ProjectMember: 'project_members',
  NovelGenre: 'novel_genres',
  Chapter: 'chapters',
  ChapterSegment: 'chapter_segments',
  AiUsageLog: 'ai_usage_logs',
  GlossaryTerm: 'glossary_terms',
  TranslationQaIssue: 'translation_qa_issues',
  ReadingProgress: 'reading_progress',
  ModerationLog: 'moderation_logs',
});

module.exports = {
  ENTITY_TABLES,
  ...enums,
};

