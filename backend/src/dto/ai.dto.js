const { validateQuickTranslation } = require('../utils/validation');

const VALID_DATASET_SPLITS = ['train', 'validation', 'test'];

function validateQuickTranslationDto(body = {}) {
  return validateQuickTranslation(body);
}

function validateDatasetExportQueryDto(query = {}) {
  const split = typeof query.split === 'string' ? query.split.trim() : 'train';
  if (!VALID_DATASET_SPLITS.includes(split)) {
    return { error: `Split không hợp lệ. Chọn: ${VALID_DATASET_SPLITS.join(', ')}` };
  }
  return { split };
}

module.exports = {
  VALID_DATASET_SPLITS,
  validateQuickTranslationDto,
  validateDatasetExportQueryDto,
};

