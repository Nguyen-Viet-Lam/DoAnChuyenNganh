module.exports = {
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  GEMINI_TIMEOUT_MS: Number(process.env.GEMINI_TIMEOUT_MS) || 60000,
  LOCAL_AI_TIMEOUT_MS: Number(process.env.LOCAL_AI_TIMEOUT_MS) || 30000,
  AI_DAILY_LIMIT: Number(process.env.AI_DAILY_LIMIT) || 100,
  AI_MAX_SEGMENTS_PER_REQUEST: Number(process.env.AI_MAX_SEGMENTS_PER_REQUEST) || 20,
  AI_BATCH_MAX_CHARS: Number(process.env.AI_BATCH_MAX_CHARS) || 8000,
  AI_MAX_CHAPTER_CHARS: Number(process.env.AI_MAX_CHAPTER_CHARS) || 100000,
  AI_SEGMENT_MAX_CHARS: Number(process.env.AI_SEGMENT_MAX_CHARS) || 1500,
  AI_MAX_RETRIES: Number(process.env.AI_MAX_RETRIES) || 2,
  STALE_TRANSLATING_MS: 5 * 60 * 1000,
};
