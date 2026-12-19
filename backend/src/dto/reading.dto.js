const { validateReadingProgressInput } = require('../utils/readingProgress');

function validateReadingProgressDto(body = {}) {
  return validateReadingProgressInput(body);
}

module.exports = {
  validateReadingProgressDto,
};

