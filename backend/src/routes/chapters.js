const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { findAdjacentChapter, summarizeChapterProgress } = require('../utils/chapterOrdering');
const { canAccessWorkspace, canManageContent } = require('../utils/permissions');
const { getPublicationTarget } = require('../utils/publicContent');

const router = express.Router({ mergeParams: true });
const CHAPTER_STATUSES = new Set(['DRAFT', 'TRANSLATING', 'PARTIAL', 'TRANSLATED', 'REVIEWED', 'FAILED', 'PUBLISHED']);
const PROTECTED_WORKFLOW_STATUSES = new Set(['REVIEWED', 'PUBLISHED']);

function validateDirectChapterStatus(status) {
  if (!CHAPTER_STATUSES.has(status)) {
    return 'Trạng thái chương không hợp lệ';
  }
  if (PROTECTED_WORKFLOW_STATUSES.has(status)) {
    return 'Hãy dùng quy trình duyệt và xuất bản; không thể đặt trực tiếp trạng thái này.';
  }
  return null;
}

// Helper đếm số từ
function countWords(str) {
  if (!str) return 0;
  return str.trim().split(/\s+/).length;
}

// Lấy danh sách chương của một tiểu thuyết
router.get('/novels/:novelId/chapters', authenticate, async (req, res) => {
  const { novelId } = req.params;

  try {
    const novel = await prisma.novel.findUnique({
      where: { id: novelId },
      select: { id: true, title: true, uploaderId: true, members: { select: { userId: true, role: true } } },
    });

    if (!novel) {
      return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    }
    if (!canAccessWorkspace(novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem danh sách chương của truyện này' });
    }

    const chapters = await prisma.chapter.findMany({
      where: { novelId },
      select: {
        id: true,
        chapterNumber: true,
        title: true,
        status: true,
        wordCount: true,
        createdAt: true,
        updatedAt: true,
        segments: { select: { status: true } },
      },
      orderBy: { chapterNumber: 'asc' },
    });

    return res.json({
      data: chapters.map(({ segments, ...chapter }) => ({
        ...chapter,
        ...summarizeChapterProgress(segments),
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tải danh sách chương' });
  }
});

// Di chuyển chương lên hoặc xuống bằng cách đổi số thứ tự với chương liền kề.
router.patch('/novels/:novelId/chapters/:id/move', authenticate, async (req, res) => {
  const { novelId, id } = req.params;
  const { direction } = req.body;

  if (!['up', 'down'].includes(direction)) {
    return res.status(400).json({ message: 'Hướng sắp xếp phải là up hoặc down' });
  }

  try {
    const novel = await prisma.novel.findUnique({
      where: { id: novelId },
      select: { uploaderId: true, members: { select: { userId: true, role: true } } },
    });
    if (!novel) return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    if (!canManageContent(novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền sắp xếp chương của truyện này' });
    }

    const chapters = await prisma.chapter.findMany({
      where: { novelId },
      select: { id: true, chapterNumber: true },
      orderBy: { chapterNumber: 'asc' },
    });
    const current = chapters.find((chapter) => chapter.id === id);
    if (!current) return res.status(404).json({ message: 'Không tìm thấy chương' });

    const adjacent = findAdjacentChapter(chapters, id, direction);
    if (!adjacent) {
      return res.status(400).json({ message: direction === 'up' ? 'Chương đã ở đầu danh sách' : 'Chương đã ở cuối danh sách' });
    }

    await prisma.$transaction([
      prisma.chapter.update({ where: { id: current.id }, data: { chapterNumber: 0 } }),
      prisma.chapter.update({ where: { id: adjacent.id }, data: { chapterNumber: current.chapterNumber } }),
      prisma.chapter.update({ where: { id: current.id }, data: { chapterNumber: adjacent.chapterNumber } }),
    ]);

    return res.json({ message: 'Đã cập nhật thứ tự chương' });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể cập nhật thứ tự chương' });
  }
});

// Lấy nội dung chi tiết một chương
router.get('/chapters/:id', authenticate, async (req, res) => {
  const { id } = req.params;

  try {
    const chapter = await prisma.chapter.findUnique({
      where: { id },
      include: {
        novel: {
          select: {
            id: true,
            title: true,
            uploaderId: true,
            members: { select: { userId: true, role: true } },
            sourceLanguage: true,
            targetLanguage: true,
          },
        },
      },
    });

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }
    if (!canAccessWorkspace(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem chương này' });
    }

    return res.json({ data: chapter });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi lấy chi tiết chương' });
  }
});

// Thêm chương mới cho tiểu thuyết
router.post('/novels/:novelId/chapters', authenticate, async (req, res) => {
  const { novelId } = req.params;
  const { chapterNumber, title, originalContent, translatedContent, status = 'DRAFT' } = req.body;

  if (!title || !originalContent) {
    return res.status(400).json({ message: 'Vui lòng cung cấp tiêu đề và nội dung gốc của chương' });
  }
  if (chapterNumber !== undefined && (!Number.isInteger(Number(chapterNumber)) || Number(chapterNumber) < 1)) {
    return res.status(400).json({ message: 'Số chương phải là số nguyên dương' });
  }
  const statusError = validateDirectChapterStatus(status);
  if (statusError) {
    return res.status(400).json({ message: statusError });
  }
  if (['REVIEWED', 'PUBLISHED'].includes(status)) {
    return res.status(400).json({ message: 'Chương mới phải hoàn tất quy trình dịch và duyệt trước khi xuất bản' });
  }

  try {
    const novel = await prisma.novel.findUnique({
      where: { id: novelId },
      include: { members: { select: { userId: true, role: true } } },
    });
    if (!novel) {
      return res.status(404).json({ message: 'Không tìm thấy tiểu thuyết' });
    }

    if (!canManageContent(novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền thêm chương cho bộ truyện này' });
    }

    // Tự động tính số thứ tự chương nếu không truyền
    let targetChapterNumber = chapterNumber;
    if (!targetChapterNumber) {
      const lastChapter = await prisma.chapter.findFirst({
        where: { novelId },
        orderBy: { chapterNumber: 'desc' },
      });
      targetChapterNumber = lastChapter ? lastChapter.chapterNumber + 1 : 1;
    }

    const wordCount = countWords(originalContent);

    const chapter = await prisma.chapter.create({
      data: {
        novelId,
        chapterNumber: Number(targetChapterNumber),
        title: title.trim(),
        originalContent: originalContent.trim(),
        translatedContent,
        status,
        wordCount,
      },
    });

    return res.status(201).json({ message: 'Tạo chương thành công', data: chapter });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `Chương số ${chapterNumber} đã tồn tại trong truyện này` });
    }
    return res.status(500).json({ message: 'Lỗi khi tạo chương' });
  }
});

// Cập nhật chương (nội dung gốc, bản dịch, tiêu đề, trạng thái)
router.put('/chapters/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const { chapterNumber, title, originalContent, translatedContent, status } = req.body;

  if (chapterNumber !== undefined && (!Number.isInteger(Number(chapterNumber)) || Number(chapterNumber) < 1)) {
    return res.status(400).json({ message: 'Số chương phải là số nguyên dương' });
  }
  if (status !== undefined) {
    const statusError = validateDirectChapterStatus(status);
    if (statusError) {
      return res.status(400).json({ message: statusError });
    }
  }

  try {
    const chapter = await prisma.chapter.findUnique({
      where: { id },
      include: {
        novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } },
        _count: { select: { segments: true } },
      },
    });

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }

    if (!canManageContent(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa chương này' });
    }
    if (chapter.status === 'PUBLISHED') {
      return res.status(409).json({ message: 'Hãy gỡ xuất bản trước khi chỉnh sửa chương' });
    }
    if (status === 'PUBLISHED') {
      return res.status(400).json({ message: 'Hãy dùng thao tác Xuất bản sau khi chương đã được duyệt' });
    }
    if (status === 'REVIEWED' && chapter.status !== 'REVIEWED') {
      return res.status(400).json({ message: 'Hãy hoàn tất quy trình biên tập và QA để duyệt chương' });
    }
    if (
      originalContent !== undefined
      && originalContent.trim() !== chapter.originalContent.trim()
      && chapter._count.segments > 0
    ) {
      return res.status(409).json({
        message: 'Không thể đổi nội dung gốc sau khi đã chia đoạn. Hãy dùng chức năng chia lại khi dịch chương.',
      });
    }

    const updateData = {};
    if (chapterNumber !== undefined) updateData.chapterNumber = Number(chapterNumber);
    if (title !== undefined) updateData.title = String(title).trim();
    if (originalContent !== undefined) {
      updateData.originalContent = originalContent;
      updateData.wordCount = countWords(originalContent);
    }
    if (translatedContent !== undefined) updateData.translatedContent = translatedContent;
    if (status !== undefined) updateData.status = status;

    const updated = await prisma.chapter.update({
      where: { id },
      data: updateData,
    });

    return res.json({ message: 'Cập nhật chương thành công', data: updated });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi cập nhật chương' });
  }
});

// Xuất bản chỉ từ REVIEWED; gỡ xuất bản đưa chương về REVIEWED.
router.patch('/chapters/:id/publication', authenticate, async (req, res) => {
  const { action } = req.body;
  if (!['publish', 'unpublish'].includes(action)) {
    return res.status(400).json({ message: 'Thao tác phải là publish hoặc unpublish' });
  }

  try {
    const chapter = await prisma.chapter.findUnique({
      where: { id: req.params.id },
      include: { novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } } },
    });
    if (!chapter) return res.status(404).json({ message: 'Không tìm thấy chương' });
    if (!canManageContent(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xuất bản chương này' });
    }

    const targetStatus = getPublicationTarget(chapter.status, action);
    if (!targetStatus) {
      return res.status(409).json({
        message: action === 'publish'
          ? 'Chỉ chương đã duyệt mới được xuất bản'
          : 'Chỉ chương đã xuất bản mới có thể gỡ xuất bản',
      });
    }
    if (action === 'publish' && !chapter.translatedContent?.trim()) {
      return res.status(400).json({ message: 'Chương chưa có bản dịch đã duyệt để xuất bản' });
    }

    const updated = await prisma.chapter.update({
      where: { id: chapter.id },
      data: { status: targetStatus },
      select: { id: true, chapterNumber: true, title: true, status: true, updatedAt: true },
    });
    return res.json({
      message: action === 'publish' ? 'Đã xuất bản chương' : 'Đã gỡ xuất bản chương',
      data: updated,
    });
  } catch {
    return res.status(500).json({ message: 'Không thể cập nhật trạng thái xuất bản' });
  }
});

// Xóa chương
router.delete('/chapters/:id', authenticate, async (req, res) => {
  const { id } = req.params;

  try {
    const chapter = await prisma.chapter.findUnique({
      where: { id },
      include: { novel: { select: { uploaderId: true, members: { select: { userId: true, role: true } } } } },
    });

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }

    if (!canManageContent(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xóa chương này' });
    }
    if (chapter.status === 'PUBLISHED') {
      return res.status(409).json({ message: 'Hãy gỡ xuất bản trước khi xóa chương' });
    }

    await prisma.chapter.delete({ where: { id } });

    return res.json({ message: 'Đã xóa chương thành công' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi xóa chương' });
  }
});

module.exports = router;
