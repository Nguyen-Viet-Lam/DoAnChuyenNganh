function validateReadingProgressInput(input = {}) {
  const chapterId = typeof input.chapterId === 'string' ? input.chapterId.trim() : '';
  const progressPercent = Number(input.progressPercent);
  if (!chapterId) return { error: 'Thiếu chương đang đọc' };
  if (!Number.isFinite(progressPercent) || progressPercent < 0 || progressPercent > 100) {
    return { error: 'Tiến độ đọc phải nằm trong khoảng 0 đến 100' };
  }
  return { chapterId, progressPercent: Math.round(progressPercent * 100) / 100 };
}

module.exports = { validateReadingProgressInput };
