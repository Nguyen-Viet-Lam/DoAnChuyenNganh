require('dotenv').config();
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const prisma = require('../src/prismaClient');
const { countWords } = require('../src/dto/chapter.dto');
const { splitIntoSegments } = require('../src/services/geminiService');
const { DEMO_LIBRARY, stableId } = require('./seed-demo-library');
const { books } = require('./demo-sources/long-fiction.json');

const GENRES = [
  { name: 'Cổ điển', slug: 'co-dien' },
  { name: 'Tâm lý', slug: 'tam-ly' },
  { name: 'Lãng mạn', slug: 'lang-man' },
  { name: 'Kiếm hiệp', slug: 'kiem-hiep' },
  { name: 'Kỳ ảo', slug: 'ky-ao' },
  { name: 'Phiêu lưu', slug: 'phieu-luu' },
];
const LEGACY_PAIRS = new Set(DEMO_LIBRARY.flatMap((n) => n.chapters.flatMap((c) => c.segments.map((s) => JSON.stringify([s.originalText, s.translatedText])))));
const LEGACY_TEXTS = new Set(DEMO_LIBRARY.flatMap((n) => n.chapters.map((c) => c.segments.map((s) => s.originalText).join('\n\n'))));
const inputDir = path.resolve(__dirname, '../../docs/demo-inputs');
if (fs.existsSync(inputDir)) {
  for (const name of fs.readdirSync(inputDir).filter((file) => file.endsWith('.txt'))) {
    LEGACY_TEXTS.add(fs.readFileSync(path.join(inputDir, name), 'utf8').trim());
  }
}

function classifyExisting(novel, book) {
  if (!novel) return 'missing';
  if (novel.chapters.length === book.chapters.length && novel.chapters.every((chapter) =>
    book.chapters.some((source) => source.chapterNumber === chapter.chapterNumber && source.originalContent === chapter.originalContent))) return 'current';
  const disposable = novel.chapters.every((chapter) =>
    chapter.status !== 'TRANSLATING'
    && LEGACY_TEXTS.has(chapter.originalContent.trim())
    && (chapter.segments.length
      ? chapter.segments.every((s) => s.translationSource === 'DEMO_FIXTURE' && LEGACY_PAIRS.has(JSON.stringify([s.originalText, s.translatedText])))
      : !chapter.translatedContent?.trim()));
  return disposable ? 'fixture' : 'edited';
}

function chapterParts(chapter) {
  return splitIntoSegments(chapter.originalContent, 700);
}

async function seedRealisticDemo() {
  if (process.env.NODE_ENV === 'production') throw new Error('Chỉ dùng bộ dữ liệu này cho demo local.');
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) {
    throw new Error('Dữ liệu demo chỉ được nạp vào PostgreSQL local.');
  }
  const defaultOwner = await prisma.user.findFirst({ where: { isLocked: false }, orderBy: { createdAt: 'asc' }, select: { id: true } });
  if (!defaultOwner) throw new Error('Cần có một tài khoản trước khi nạp dữ liệu.');
  const author = await prisma.user.findUnique({ where: { email: 'author.demo@novelverse.local' }, select: { id: true } });
  const definitions = [
    { id: DEMO_LIBRARY[0].id, key: 'hong-lau-mong' },
    { id: DEMO_LIBRARY[1].id, key: 'thuy-hu' },
    { id: DEMO_LIBRARY[2].id, key: 'pride-prejudice' },
    { id: DEMO_LIBRARY[3].id, key: 'alice' },
    ...(author ? [
      { id: stableId('role-demo-2026-12-19:van-thanh-ky'), key: 'hong-lau-mong', ownerId: author.id, workspace: true },
      { id: stableId('role-demo-2026-12-19:last-lighthouse'), key: 'alice', ownerId: author.id, workspace: true },
    ] : []),
  ];
  const existing = await prisma.novel.findMany({
    where: { id: { in: definitions.map((d) => d.id) } },
    include: { chapters: { include: { segments: true, qaIssues: true } }, glossaryTerms: true, genres: true, members: true, readingProgress: true },
  });
  const existingById = new Map(existing.map((n) => [n.id, n]));
  const plans = definitions.map((definition) => {
    const book = books.find((b) => b.key === definition.key);
    const novel = existingById.get(definition.id);
    return { definition, book, novel, state: classifyExisting(novel, book) };
  });
  if (plans.some((p) => p.state === 'edited')) throw new Error('Có bản dịch đã chỉnh sửa hoặc đang chạy; dừng để không ghi đè.');
  if (plans.every((p) => p.state === 'current')) return { status: 'unchanged', message: 'Giữ nguyên bản dịch và tiến độ đã có.' };
  const backup = path.join(os.tmpdir(), `novelverse-demo-before-long-${Date.now()}.json`);
  fs.writeFileSync(backup, JSON.stringify(existing, null, 2), 'utf8');
  const result = await prisma.$transaction(async (tx) => {
    const genreIds = new Map();
    for (const genre of GENRES) {
      const saved = await tx.genre.upsert({ where: { slug: genre.slug }, update: {}, create: genre });
      genreIds.set(genre.slug, saved.id);
    }
    // Move the reader demo's sample positions to genuinely published long books.
    const reader = await tx.user.findUnique({ where: { email: 'reader.demo@novelverse.local' }, select: { id: true } });
    if (reader) {
      const progress = await tx.readingProgress.findMany({ where: { userId: reader.id, novelId: { in: definitions.map((d) => d.id) } }, orderBy: { createdAt: 'asc' } });
      const publicBooks = await tx.novel.findMany({ where: { id: { notIn: definitions.map((d) => d.id) }, visibility: 'PUBLIC' }, include: { chapters: { where: { status: 'PUBLISHED' }, orderBy: { chapterNumber: 'asc' }, take: 1 } }, orderBy: { title: 'asc' } });
      const readable = publicBooks.filter((n) => n.chapters.length > 0);
      for (let i = 0; i < progress.length && i < readable.length; i += 1) {
        await tx.readingProgress.update({ where: { id: progress[i].id }, data: { novelId: readable[i].id, chapterId: readable[i].chapters[0].id } });
      }
    }
    const prepared = [];
    for (const { definition, book, novel, state } of plans) {
      if (state === 'current') continue;
      const title = `${book.title}${definition.workspace ? ' — dự án dịch' : ''}`;
      const values = {
        title, originalTitle: book.originalTitle, author: book.author,
        description: `Nguyên văn tiểu thuyết ${book.sourceLanguage === 'zh' ? 'Trung' : 'Anh'}, gồm 4 chương đầy đủ để dịch và biên tập theo từng đoạn. Nguồn: ${book.sourceUrl}.`,
        sourceLanguage: book.sourceLanguage, targetLanguage: 'vi', coverUrl: book.coverUrl,
        visibility: 'PRIVATE', status: 'ONGOING', uploaderId: novel?.uploaderId || definition.ownerId || defaultOwner.id,
      };
      await tx.novel.upsert({ where: { id: definition.id }, update: values, create: { id: definition.id, ...values } });
      await tx.novelGenre.deleteMany({ where: { novelId: definition.id } });
      await tx.novelGenre.createMany({ data: book.genres.map((slug) => ({ novelId: definition.id, genreId: genreIds.get(slug) })) });
      await tx.glossaryTerm.deleteMany({ where: { novelId: definition.id } });
      await tx.glossaryTerm.createMany({ data: book.glossary.map(([originalTerm, vietnameseTerm, category]) => ({ novelId: definition.id, originalTerm, vietnameseTerm, category })) });
      for (const source of book.chapters) {
        const prior = novel?.chapters.find((c) => c.chapterNumber === source.chapterNumber);
        if (prior) {
          await tx.translationQaIssue.deleteMany({ where: { chapterId: prior.id } });
          await tx.chapterSegment.deleteMany({ where: { chapterId: prior.id } });
        }
        const parts = chapterParts(source);
        const chapter = await tx.chapter.upsert({
          where: { novelId_chapterNumber: { novelId: definition.id, chapterNumber: source.chapterNumber } },
          update: { title: source.title, originalContent: source.originalContent, translatedContent: null, status: 'DRAFT', wordCount: countWords(source.originalContent), translationStyle: 'natural' },
          create: { id: stableId(`realistic-demo:${definition.id}:chapter:${source.chapterNumber}`), novelId: definition.id, chapterNumber: source.chapterNumber, title: source.title, originalContent: source.originalContent, status: 'DRAFT', wordCount: countWords(source.originalContent), translationStyle: 'natural' },
        });
        await tx.chapterSegment.createMany({ data: parts.map((originalText, orderIndex) => ({ chapterId: chapter.id, orderIndex, originalText, status: 'PENDING', needsReview: false })) });
        prepared.push({ novelId: definition.id, novel: title, chapterId: chapter.id, chapter: source.chapterNumber, characters: source.originalContent.length, segments: parts.length });
      }
    }
    const published = await tx.chapter.findMany({ where: { status: 'PUBLISHED' }, select: { id: true, originalContent: true, wordCount: true } });
    for (const chapter of published) {
      const wordCount = countWords(chapter.originalContent);
      if (wordCount !== chapter.wordCount) await tx.chapter.update({ where: { id: chapter.id }, data: { wordCount } });
    }
    return prepared;
  }, { timeout: 30000 });
  return { status: 'prepared', backup, chapters: result };
}

if (require.main === module) {
  seedRealisticDemo().then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((error) => { console.error(JSON.stringify({ status: 'failed', code: error.code || error.name, message: error.code ? 'Không thể nạp dữ liệu.' : error.message })); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}

module.exports = { books, chapterParts, classifyExisting, seedRealisticDemo };
