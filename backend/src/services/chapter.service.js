const { countWords, toChapterListItemDto } = require('../dto/chapter.dto');
const { getPublicationTarget } = require('../dto/public.dto');
const chapterRepository = require('../repositories/chapter.repository');
const { createHttpError } = require('../utils/appError');
const { findAdjacentChapter } = require('../utils/chapterOrdering');
const { canAccessWorkspace, canManageContent } = require('../utils/permissions');

async function listChaptersByNovel(novelId, user) {
  const novel = await chapterRepository.findNovelAccessById(novelId);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (!canAccessWorkspace(novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem danh sách chương của truyện này');
  }

  const chapters = await chapterRepository.findChaptersByNovelId(novelId);
  return chapters.map(toChapterListItemDto);
}

async function moveChapterOrder({ novelId, chapterId, direction, user }) {
  const novel = await chapterRepository.findNovelAccessById(novelId);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (!canManageContent(novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền sắp xếp chương của truyện này');
  }

  const chapters = await chapterRepository.findChapterOrderList(novelId);
  const current = chapters.find((chapter) => chapter.id === chapterId);
  if (!current) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }

  const adjacent = findAdjacentChapter(chapters, chapterId, direction);
  if (!adjacent) {
    throw createHttpError(400, direction === 'up' ? 'Chương đã ở đầu danh sách' : 'Chương đã ở cuối danh sách');
  }

  await chapterRepository.swapChapterNumbers(current, adjacent);
}

async function getChapterDetail(chapterId, user) {
  const chapter = await chapterRepository.findChapterDetailById(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canAccessWorkspace(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem chương này');
  }
  return chapter;
}

async function createChapter({ novelId, payload, user }) {
  const novel = await chapterRepository.findNovelAccessById(novelId);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (!canManageContent(novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền thêm chương cho bộ truyện này');
  }

  let targetChapterNumber = payload.chapterNumber;
  if (!targetChapterNumber) {
    const lastNumber = await chapterRepository.findLastChapterNumber(novelId);
    targetChapterNumber = lastNumber + 1;
  }

  try {
    return await chapterRepository.createChapter({
      novelId,
      chapterNumber: targetChapterNumber,
      title: payload.title,
      originalContent: payload.originalContent,
      translatedContent: payload.translatedContent,
      status: payload.status,
      wordCount: payload.wordCount,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw createHttpError(409, `Chương số ${payload.chapterNumber} đã tồn tại trong truyện này`);
    }
    throw error;
  }
}

async function updateChapter({ chapterId, payload, user }) {
  const chapter = await chapterRepository.findChapterForUpdate(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canManageContent(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền chỉnh sửa chương này');
  }
  if (chapter.status === 'PUBLISHED') {
    throw createHttpError(409, 'Hãy gỡ xuất bản trước khi chỉnh sửa chương');
  }

  const { chapterNumber, title, originalContent, translatedContent, status } = payload;
  if (status === 'PUBLISHED') {
    throw createHttpError(400, 'Hãy dùng thao tác Xuất bản sau khi chương đã được duyệt');
  }
  if (status === 'REVIEWED' && chapter.status !== 'REVIEWED') {
    throw createHttpError(400, 'Hãy hoàn tất quy trình biên tập và QA để duyệt chương');
  }
  if (
    originalContent !== undefined
    && originalContent.trim() !== chapter.originalContent.trim()
    && chapter._count.segments > 0
  ) {
    throw createHttpError(409, 'Không thể đổi nội dung gốc sau khi đã chia đoạn. Hãy dùng chức năng chia lại khi dịch chương.');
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

  return chapterRepository.updateChapter(chapterId, updateData);
}

async function updateChapterPublication({ chapterId, action, user }) {
  const chapter = await chapterRepository.findChapterForPublication(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canManageContent(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xuất bản chương này');
  }
  if (action === 'publish' && chapter.novel.isSuspended) {
    throw createHttpError(403, 'Tác phẩm đang bị quản trị viên đình chỉ, không thể xuất bản chương mới');
  }

  const targetStatus = getPublicationTarget(chapter.status, action);
  if (!targetStatus) {
    throw createHttpError(
      409,
      action === 'publish'
        ? 'Chỉ chương đã duyệt mới được xuất bản'
        : 'Chỉ chương đã xuất bản mới có thể gỡ xuất bản'
    );
  }
  if (action === 'publish' && !chapter.translatedContent?.trim()) {
    throw createHttpError(400, 'Chương chưa có bản dịch đã duyệt để xuất bản');
  }

  const updated = await chapterRepository.updateChapterStatus(chapter.id, targetStatus);
  return {
    message: action === 'publish' ? 'Đã xuất bản chương' : 'Đã gỡ xuất bản chương',
    data: updated,
  };
}

async function deleteChapter(chapterId, user) {
  const chapter = await chapterRepository.findChapterForPublication(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canManageContent(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xóa chương này');
  }
  if (chapter.status === 'PUBLISHED') {
    throw createHttpError(409, 'Hãy gỡ xuất bản trước khi xóa chương');
  }

  await chapterRepository.deleteChapterById(chapterId);
}

module.exports = {
  createChapter,
  deleteChapter,
  getChapterDetail,
  listChaptersByNovel,
  moveChapterOrder,
  updateChapter,
  updateChapterPublication,
};

