const {
  toNovelDetailDto,
  toNovelSummaryDto,
} = require('../dto/novel.dto');
const novelRepository = require('../repositories/novel.repository');
const { createHttpError } = require('../utils/appError');
const { canAccessWorkspace, roleFromNovel } = require('../utils/permissions');

function buildNovelAccessWhere(user) {
  return user.role === 'ADMIN'
    ? {}
    : { OR: [{ uploaderId: user.sub }, { members: { some: { userId: user.sub } } }] };
}

async function listNovels(queryDto, user) {
  const { page, limit, skip, q, status, genreId, sourceLanguage } = queryDto;
  const where = buildNovelAccessWhere(user);
  if (user.role === 'ADMIN' && queryDto.uploaderId) where.uploaderId = queryDto.uploaderId;

  if (q) {
    where.AND = [{
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { originalTitle: { contains: q, mode: 'insensitive' } },
        { author: { contains: q, mode: 'insensitive' } },
      ],
    }];
  }
  if (status) where.status = status;
  if (sourceLanguage) where.sourceLanguage = sourceLanguage;
  if (genreId) where.genres = { some: { genreId } };

  const [total, novels] = await novelRepository.findNovelsPaged({
    where,
    skip,
    take: limit,
    userId: user.sub,
  });

  return {
    data: novels.map((novel) => toNovelSummaryDto(novel, user)),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getNovelById(id, user) {
  const novel = await novelRepository.findNovelDetailById(id, user.sub);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (!canAccessWorkspace(novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem bộ truyện này');
  }
  return toNovelDetailDto(novel, user);
}

async function createNovel(payload, user) {
  const novel = await novelRepository.createNovel({
    ...payload,
    uploaderId: user.sub,
  });
  return {
    ...novel,
    genres: novel.genres.map((g) => g.genre),
  };
}

async function updateNovel(id, { updateData, genreIds }, user) {
  const existing = await novelRepository.findNovelWithMembersById(id, user.sub);
  if (!existing) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (roleFromNovel(existing, user) !== 'OWNER') {
    throw createHttpError(403, 'Bạn không có quyền chỉnh sửa bộ truyện này');
  }

  const updated = await novelRepository.updateNovelWithGenres(id, updateData, genreIds);
  return {
    ...updated,
    genres: updated.genres.map((g) => g.genre),
  };
}

async function deleteNovel(id, user) {
  const existing = await novelRepository.findNovelWithMembersById(id, user.sub);
  if (!existing) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (roleFromNovel(existing, user) !== 'OWNER') {
    throw createHttpError(403, 'Bạn không có quyền xóa bộ truyện này');
  }
  await novelRepository.deleteNovelById(id);
}

module.exports = {
  createNovel,
  deleteNovel,
  getNovelById,
  listNovels,
  updateNovel,
};
