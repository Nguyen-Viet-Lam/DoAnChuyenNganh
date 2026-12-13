const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { summarizeChapterProgress } = require('../utils/chapterOrdering');
const { roleFromNovel, canAccessWorkspace } = require('../utils/permissions');
const { validateCoverUrl } = require('../utils/validation');

const router = express.Router();
const NOVEL_STATUSES = new Set(['DRAFT', 'ONGOING', 'COMPLETED']);
const SUPPORTED_LANGUAGES = new Set(['zh', 'en', 'vi']);
const VISIBILITIES = new Set(['PRIVATE', 'TEAM', 'PUBLIC']);

// Lấy danh sách tiểu thuyết (có phân trang, tìm kiếm, lọc)
router.get('/', authenticate, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const { q, status, genreId, sourceLanguage } = req.query;

    const where = req.user.role === 'ADMIN'
      ? {}
      : { OR: [{ uploaderId: req.user.sub }, { members: { some: { userId: req.user.sub } } }] };

    if (q) {
      where.AND = [{ OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { originalTitle: { contains: q, mode: 'insensitive' } },
        { author: { contains: q, mode: 'insensitive' } },
      ] }];
    }

    if (status) {
      where.status = status;
    }

    if (sourceLanguage) {
      where.sourceLanguage = sourceLanguage;
    }

    if (genreId) {
      where.genres = {
        some: { genreId },
      };
    }

    const [total, novels] = await Promise.all([
      prisma.novel.count({ where }),
      prisma.novel.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          uploader: {
            select: { id: true, displayName: true },
          },
          genres: {
            include: {
              genre: true,
            },
          },
          _count: {
            select: { chapters: true },
          },
          members: { where: { userId: req.user.sub }, select: { userId: true, role: true } },
        },
      }),
    ]);

    const formattedNovels = novels.map((novel) => ({
      ...novel,
      accessRole: roleFromNovel(novel, req.user),
      genres: novel.genres.map((g) => g.genre),
      totalChapters: novel._count.chapters,
    }));

    return res.json({
      data: formattedNovels,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tải danh sách tiểu thuyết' });
  }
});

// Danh sách truyện thuộc tài khoản hiện tại, dùng cho màn hình quản lý
router.get('/mine', authenticate, async (req, res) => {
  try {
    const novels = await prisma.novel.findMany({
      where: req.user.role === 'ADMIN'
        ? {}
        : { OR: [{ uploaderId: req.user.sub }, { members: { some: { userId: req.user.sub } } }] },
      include: {
        genres: { include: { genre: true } },
        chapters: {
          select: {
            segments: { select: { status: true } },
          },
        },
        _count: { select: { chapters: true, glossaryTerms: true } },
        members: { where: { userId: req.user.sub }, select: { userId: true, role: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return res.json({
      data: novels.map((novel) => {
        const allSegments = novel.chapters.flatMap((chapter) => chapter.segments);
        const progress = summarizeChapterProgress(allSegments);
        const { chapters, ...novelData } = novel;
        return {
          ...novelData,
          accessRole: roleFromNovel(novel, req.user),
          genres: novel.genres.map((item) => item.genre),
          totalChapters: novel._count.chapters,
          totalGlossaryTerms: novel._count.glossaryTerms,
          ...progress,
        };
      }),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể tải danh sách truyện của bạn' });
  }
});

// Lấy chi tiết một tiểu thuyết theo ID
router.get('/:id', authenticate, async (req, res) => {
  const { id } = req.params;

  try {
    const novel = await prisma.novel.findUnique({
      where: { id },
      include: {
        uploader: {
          select: { id: true, displayName: true },
        },
        genres: {
          include: {
            genre: true,
          },
        },
        chapters: {
          select: {
            id: true,
            chapterNumber: true,
            title: true,
            status: true,
            wordCount: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { chapterNumber: 'asc' },
        },
        members: { where: { userId: req.user.sub }, select: { userId: true, role: true } },
      },
    });

    if (!novel) {
      return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    }
    if (!canAccessWorkspace(novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem bộ truyện này' });
    }

    return res.json({
      data: {
        ...novel,
        accessRole: roleFromNovel(novel, req.user),
        genres: novel.genres.map((g) => g.genre),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi lấy chi tiết tiểu thuyết' });
  }
});

// Tạo tiểu thuyết mới (yêu cầu đăng nhập)
router.post('/', authenticate, async (req, res) => {
  const {
    title,
    originalTitle,
    author,
    description,
    coverUrl,
    sourceLanguage = 'zh',
    targetLanguage = 'vi',
    status = 'ONGOING',
    visibility = 'PRIVATE',
    genreIds = [],
  } = req.body;

  if (!title) {
    return res.status(400).json({ message: 'Tiêu đề tiểu thuyết không được để trống' });
  }
  if (!NOVEL_STATUSES.has(status)) return res.status(400).json({ message: 'Trạng thái truyện không hợp lệ' });
  if (!VISIBILITIES.has(visibility)) return res.status(400).json({ message: 'Phạm vi dự án không hợp lệ' });
  if (!SUPPORTED_LANGUAGES.has(sourceLanguage) || !SUPPORTED_LANGUAGES.has(targetLanguage)) {
    return res.status(400).json({ message: 'Ngôn ngữ nguồn hoặc đích không được hỗ trợ' });
  }
  const coverCheck = validateCoverUrl(coverUrl);
  if (coverCheck.error) return res.status(400).json({ message: coverCheck.error });

  try {
    const novel = await prisma.novel.create({
      data: {
        title: title.trim(),
        originalTitle,
        author,
        description,
        coverUrl: coverCheck.coverUrl,
        sourceLanguage,
        targetLanguage,
        status,
        visibility,
        uploaderId: req.user.sub,
        genres: {
          create: genreIds.map((genreId) => ({
            genre: { connect: { id: genreId } },
          })),
        },
      },
      include: {
        genres: {
          include: { genre: true },
        },
      },
    });

    return res.status(201).json({
      message: 'Tạo tiểu thuyết thành công',
      data: {
        ...novel,
        genres: novel.genres.map((g) => g.genre),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tạo tiểu thuyết' });
  }
});

// Cập nhật thông tin tiểu thuyết (Chủ sở hữu hoặc ADMIN)
router.put('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const {
    title,
    originalTitle,
    author,
    description,
    coverUrl,
    sourceLanguage,
    targetLanguage,
    status,
    visibility,
    genreIds,
  } = req.body;

  if (status !== undefined && !NOVEL_STATUSES.has(status)) {
    return res.status(400).json({ message: 'Trạng thái truyện không hợp lệ' });
  }
  if (visibility !== undefined && !VISIBILITIES.has(visibility)) {
    return res.status(400).json({ message: 'Phạm vi dự án không hợp lệ' });
  }
  if (sourceLanguage !== undefined && !SUPPORTED_LANGUAGES.has(sourceLanguage)) {
    return res.status(400).json({ message: 'Ngôn ngữ nguồn không được hỗ trợ' });
  }
  if (targetLanguage !== undefined && !SUPPORTED_LANGUAGES.has(targetLanguage)) {
    return res.status(400).json({ message: 'Ngôn ngữ đích không được hỗ trợ' });
  }
  let sanitizedCoverUrl;
  if (coverUrl !== undefined) {
    const coverCheck = validateCoverUrl(coverUrl);
    if (coverCheck.error) return res.status(400).json({ message: coverCheck.error });
    sanitizedCoverUrl = coverCheck.coverUrl;
  }

  try {
    const existing = await prisma.novel.findUnique({
      where: { id },
      include: { members: { where: { userId: req.user.sub }, select: { userId: true, role: true } } },
    });
    if (!existing) {
      return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    }

    if (roleFromNovel(existing, req.user) !== 'OWNER') {
      return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa bộ truyện này' });
    }

    const updateData = {
      ...(title !== undefined && { title }),
      ...(originalTitle !== undefined && { originalTitle }),
      ...(author !== undefined && { author }),
      ...(description !== undefined && { description }),
      ...(coverUrl !== undefined && { coverUrl: sanitizedCoverUrl }),
      ...(sourceLanguage !== undefined && { sourceLanguage }),
      ...(targetLanguage !== undefined && { targetLanguage }),
      ...(status !== undefined && { status }),
      ...(visibility !== undefined && { visibility }),
    };

    if (Array.isArray(genreIds)) {
      await prisma.novelGenre.deleteMany({ where: { novelId: id } });
      updateData.genres = {
        create: genreIds.map((genreId) => ({
          genre: { connect: { id: genreId } },
        })),
      };
    }

    const updated = await prisma.novel.update({
      where: { id },
      data: updateData,
      include: {
        genres: {
          include: { genre: true },
        },
      },
    });

    return res.json({
      message: 'Cập nhật tiểu thuyết thành công',
      data: {
        ...updated,
        genres: updated.genres.map((g) => g.genre),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi cập nhật tiểu thuyết' });
  }
});

// Xóa tiểu thuyết (Chủ sở hữu hoặc ADMIN)
router.delete('/:id', authenticate, async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await prisma.novel.findUnique({
      where: { id },
      include: { members: { where: { userId: req.user.sub }, select: { userId: true, role: true } } },
    });
    if (!existing) {
      return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    }

    if (roleFromNovel(existing, req.user) !== 'OWNER') {
      return res.status(403).json({ message: 'Bạn không có quyền xóa bộ truyện này' });
    }

    await prisma.novel.delete({ where: { id } });

    return res.json({ message: 'Đã xóa tiểu thuyết thành công' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi xóa tiểu thuyết' });
  }
});

module.exports = router;
