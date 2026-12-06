const express = require('express');
const prisma = require('../prismaClient');
const {
  PUBLIC_NOVEL_LIST_SELECT,
  PUBLIC_CHAPTER_LIST_SELECT,
  PUBLIC_CHAPTER_READ_SELECT,
  formatPublicNovel,
} = require('../utils/publicContent');

const router = express.Router();

router.get('/novels', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const genreId = String(req.query.genreId || '').trim();
  const where = { chapters: { some: { status: 'PUBLISHED' } } };

  if (q) {
    where.AND = [{ OR: [
      { title: { contains: q, mode: 'insensitive' } },
      { author: { contains: q, mode: 'insensitive' } },
    ] }];
  }
  if (genreId) where.genres = { some: { genreId } };

  try {
    const novels = await prisma.novel.findMany({
      where,
      select: PUBLIC_NOVEL_LIST_SELECT,
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
    return res.json({ data: novels.map(formatPublicNovel) });
  } catch {
    return res.status(500).json({ message: 'Không thể tải thư viện đọc' });
  }
});

router.get('/novels/:id', async (req, res) => {
  try {
    const novel = await prisma.novel.findFirst({
      where: { id: req.params.id, chapters: { some: { status: 'PUBLISHED' } } },
      select: {
        ...PUBLIC_NOVEL_LIST_SELECT,
        chapters: {
          where: { status: 'PUBLISHED' },
          select: PUBLIC_CHAPTER_LIST_SELECT,
          orderBy: { chapterNumber: 'asc' },
        },
      },
    });
    if (!novel) return res.status(404).json({ message: 'Không tìm thấy truyện đã xuất bản' });
    return res.json({ data: formatPublicNovel(novel) });
  } catch {
    return res.status(500).json({ message: 'Không thể tải thông tin truyện' });
  }
});

router.get('/chapters/:id', async (req, res) => {
  try {
    const chapter = await prisma.chapter.findFirst({
      where: { id: req.params.id, status: 'PUBLISHED' },
      select: PUBLIC_CHAPTER_READ_SELECT,
    });
    if (!chapter) return res.status(404).json({ message: 'Không tìm thấy chương đã xuất bản' });
    return res.json({
      data: {
        id: chapter.id,
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        content: chapter.translatedContent || '',
        updatedAt: chapter.updatedAt,
        novel: chapter.novel,
      },
    });
  } catch {
    return res.status(500).json({ message: 'Không thể tải nội dung chương' });
  }
});

module.exports = router;
