const { TERM_CATEGORIES } = require('../entities/enums');

function parseCreateGlossaryDto(body = {}) {
  const { originalTerm, vietnameseTerm, category = 'CHARACTER', notes } = body;
  if (!originalTerm || !vietnameseTerm) {
    return { error: 'Vui lòng cung cấp từ gốc và từ dịch tiếng Việt' };
  }
  const cleanCategory = String(category).toUpperCase();
  if (!TERM_CATEGORIES.includes(cleanCategory)) {
    return { error: `Danh mục không hợp lệ. Chỉ chấp nhận: ${TERM_CATEGORIES.join(', ')}` };
  }
  return {
    originalTerm: String(originalTerm).trim(),
    vietnameseTerm: String(vietnameseTerm).trim(),
    category: cleanCategory,
    notes: notes ? String(notes).trim() : null,
  };
}

function parseBatchGlossaryDto(body = {}) {
  const { terms } = body;
  if (!Array.isArray(terms) || terms.length === 0) {
    return { error: 'Vui lòng gửi mảng danh sách thuật ngữ (terms)' };
  }
  return { terms };
}

function parseUpdateGlossaryDto(body = {}) {
  const { originalTerm, vietnameseTerm, category, notes } = body;
  const updateData = {};
  if (originalTerm !== undefined) updateData.originalTerm = String(originalTerm).trim();
  if (vietnameseTerm !== undefined) updateData.vietnameseTerm = String(vietnameseTerm).trim();
  if (category !== undefined) {
    const cleanCat = String(category).toUpperCase();
    if (!TERM_CATEGORIES.includes(cleanCat)) {
      return { error: `Danh mục không hợp lệ. Chỉ chấp nhận: ${TERM_CATEGORIES.join(', ')}` };
    }
    updateData.category = cleanCat;
  }
  if (notes !== undefined) updateData.notes = notes ? String(notes).trim() : null;
  return { updateData };
}

module.exports = {
  parseBatchGlossaryDto,
  parseCreateGlossaryDto,
  parseUpdateGlossaryDto,
};

