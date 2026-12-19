const { validateCreateGenreDto } = require('../dto/genre.dto');
const genreService = require('../services/genre.service');
const { sendErrorResponse } = require('../utils/appError');

async function getAll(req, res) {
  try {
    const genres = await genreService.listGenres();
    return res.json({ data: genres });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi lấy danh sách thể loại');
  }
}

async function create(req, res) {
  const parsed = validateCreateGenreDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  try {
    const genre = await genreService.createGenre(parsed);
    return res.status(201).json({ message: 'Tạo thể loại thành công', data: genre });
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi tạo thể loại');
  }
}

module.exports = {
  create,
  getAll,
};

