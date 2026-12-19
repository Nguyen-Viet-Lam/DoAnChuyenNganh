function validateCreateGenreDto(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() || null : null;

  if (!name || !slug) {
    return { error: 'Vui lòng cung cấp tên (name) và slug của thể loại' };
  }
  return { name, slug, description };
}

module.exports = {
  validateCreateGenreDto,
};
