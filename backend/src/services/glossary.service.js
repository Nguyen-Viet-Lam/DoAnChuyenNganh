const { TERM_CATEGORIES } = require('../entities/enums');
const glossaryRepository = require('../repositories/glossary.repository');
const { createHttpError } = require('../utils/appError');
const { canAccessWorkspace, canEditNovel } = require('../utils/permissions');

async function ensureNovelGlossaryEditAccess(novelId, user) {
  const novel = await glossaryRepository.findNovelForGlossaryAccess(novelId);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tiểu thuyết');
  }
  if (!canEditNovel(novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền quản lý thuật ngữ của bộ truyện này');
  }
  return novel;
}

async function listGlossaryTerms({ novelId, q, category, user }) {
  await ensureNovelGlossaryEditAccess(novelId, user);

  const where = { novelId };
  if (category && TERM_CATEGORIES.includes(String(category).toUpperCase())) {
    where.category = String(category).toUpperCase();
  }
  if (q) {
    where.OR = [
      { originalTerm: { contains: q, mode: 'insensitive' } },
      { vietnameseTerm: { contains: q, mode: 'insensitive' } },
      { notes: { contains: q, mode: 'insensitive' } },
    ];
  }

  const terms = await glossaryRepository.findGlossaryTermsByNovel(where);
  const countsByCategory = terms.reduce((acc, term) => {
    acc[term.category] = (acc[term.category] || 0) + 1;
    return acc;
  }, {});

  return {
    data: terms,
    summary: {
      total: terms.length,
      byCategory: countsByCategory,
    },
  };
}

async function createGlossaryTerm({ novelId, payload, user }) {
  await ensureNovelGlossaryEditAccess(novelId, user);

  const existing = await glossaryRepository.findGlossaryTermByOriginal(novelId, payload.originalTerm);
  if (existing) {
    throw createHttpError(409, `Thuật ngữ gốc "${payload.originalTerm}" đã tồn tại trong bộ truyện này`);
  }

  return glossaryRepository.createGlossaryTerm({
    novelId,
    ...payload,
  });
}

async function batchImportGlossaryTerms({ novelId, terms, user }) {
  await ensureNovelGlossaryEditAccess(novelId, user);

  const created = [];
  const skipped = [];

  for (const item of terms) {
    if (!item.originalTerm || !item.vietnameseTerm) {
      skipped.push({ item, reason: 'Thiếu từ gốc hoặc từ dịch' });
      continue;
    }
    const cat = String(item.category || 'CHARACTER').toUpperCase();
    const validCat = TERM_CATEGORIES.includes(cat) ? cat : 'CHARACTER';

    try {
      const term = await glossaryRepository.upsertGlossaryTerm({
        novelId,
        originalTerm: String(item.originalTerm).trim(),
        vietnameseTerm: String(item.vietnameseTerm).trim(),
        category: validCat,
        notes: item.notes ? String(item.notes).trim() : null,
      });
      created.push(term);
    } catch {
      skipped.push({ item, reason: 'Không thể lưu thuật ngữ' });
    }
  }

  return {
    message: `Đã xử lý ${created.length} thuật ngữ`,
    createdCount: created.length,
    skippedCount: skipped.length,
    data: created,
    skipped,
  };
}

async function getGlossaryTermById(id, user) {
  const term = await glossaryRepository.findGlossaryTermWithNovelAccess(id);
  if (!term) {
    throw createHttpError(404, 'Không tìm thấy thuật ngữ');
  }
  if (!canAccessWorkspace(term.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem thuật ngữ này');
  }
  return term;
}

async function updateGlossaryTerm({ id, updateData, user }) {
  const term = await glossaryRepository.findGlossaryTermWithNovelAccess(id);
  if (!term) {
    throw createHttpError(404, 'Không tìm thấy thuật ngữ');
  }
  if (!canEditNovel(term.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền chỉnh sửa thuật ngữ này');
  }

  try {
    return await glossaryRepository.updateGlossaryTerm(id, updateData);
  } catch (error) {
    if (error.code === 'P2002') {
      throw createHttpError(409, 'Từ gốc này đã tồn tại trong bộ truyện');
    }
    throw error;
  }
}

async function deleteGlossaryTerm(id, user) {
  const term = await glossaryRepository.findGlossaryTermWithNovelAccess(id);
  if (!term) {
    throw createHttpError(404, 'Không tìm thấy thuật ngữ');
  }
  if (!canEditNovel(term.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xóa thuật ngữ này');
  }
  await glossaryRepository.deleteGlossaryTerm(id);
}

module.exports = {
  batchImportGlossaryTerms,
  createGlossaryTerm,
  deleteGlossaryTerm,
  getGlossaryTermById,
  listGlossaryTerms,
  updateGlossaryTerm,
};

