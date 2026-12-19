const { STYLE_GUIDES } = require('../services/geminiService');
const { TRANSLATION_MODES } = require('../services/localAiService');
const { QUALITY_PROFILES } = require('../services/qualityGateService');

function parseTranslateChapterDto(body = {}) {
  const {
    style: requestedStyle = 'natural',
    resegment = false,
    mode = 'gemini',
    qualityProfile = 'balanced',
    async: runAsync = false,
  } = body;
  const style = requestedStyle === 'literary' ? 'natural' : requestedStyle;

  if (!STYLE_GUIDES[style]) {
    return { error: `Phong cách không hợp lệ. Chọn: ${Object.keys(STYLE_GUIDES).join(', ')}` };
  }
  if (!TRANSLATION_MODES.includes(mode)) {
    return { error: `Chế độ dịch không hợp lệ. Chọn: ${TRANSLATION_MODES.join(', ')}` };
  }
  if (!QUALITY_PROFILES[qualityProfile]) {
    return { error: `Quality profile khong hop le. Chon: ${Object.keys(QUALITY_PROFILES).join(', ')}` };
  }
  return { style, resegment: Boolean(resegment), mode, qualityProfile, runAsync: Boolean(runAsync) };
}

function parseRetranslateSegmentDto(body = {}) {
  const requestedStyle = body?.style;
  const qualityProfile = body?.qualityProfile || 'balanced';
  const style = requestedStyle === 'literary' ? 'natural' : requestedStyle;

  if (style && !STYLE_GUIDES[style]) {
    return { error: 'Phong cách dịch không hợp lệ' };
  }
  if (!QUALITY_PROFILES[qualityProfile]) {
    return { error: `Quality profile khong hop le. Chon: ${Object.keys(QUALITY_PROFILES).join(', ')}` };
  }
  return { style, qualityProfile };
}

module.exports = {
  parseRetranslateSegmentDto,
  parseTranslateChapterDto,
};

