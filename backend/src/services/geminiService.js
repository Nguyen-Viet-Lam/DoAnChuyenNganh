const { GoogleGenAI } = require('@google/genai');

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const STYLE_GUIDES = {
  modern: 'hiện đại: câu văn gọn, đời thường, từ ngữ đương đại',
  natural: 'tự nhiên: mượt mà, dễ đọc, sát nghĩa nhưng không cứng nhắc',
  ancient: 'cổ trang: văn phong trang nhã, dùng từ Hán Việt vừa phải, xưng hô thời xưa',
  wuxia: 'kiếm hiệp: hào sảng, giang hồ, xưng hô huynh/đệ/tại hạ phù hợp',
  xianxia: 'tiên hiệp: huyền ảo, giữ thuật ngữ tu luyện/cảnh giới theo Hán Việt',
};
const DEFAULT_STYLE = 'natural';

const LANG_NAMES = {
  zh: 'tiếng Trung',
  en: 'tiếng Anh',
  vi: 'tiếng Việt',
};

// Theo dõi các key đang tạm chạm hạn mức trong tiến trình hiện tại
const keyCooldownUntil = new Map();
let keyCursor = 0;

class TranslationError extends Error {
  constructor(message, { retryable = false, quota = false } = {}) {
    super(message);
    this.name = 'TranslationError';
    this.retryable = retryable;
    this.quota = quota;
  }
}

function getConfiguredKeys(env = process.env) {
  const rawList = [
    ...(String(env.GEMINI_API_KEYS || '').split(',')),
    env.GEMINI_API_KEY || '',
  ];
  const seen = new Set();
  const keys = [];
  for (const raw of rawList) {
    const key = String(raw || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
  }
  return keys;
}

function createGeminiClient(apiKey) {
  const timeout = Number(process.env.GEMINI_TIMEOUT_MS) || 60000;
  return new GoogleGenAI({ apiKey, httpOptions: { timeout } });
}

// Chọn danh sách key khả dụng theo vòng xoay, bỏ qua key vừa chạm quota gần đây
function pickOrderedKeys(env = process.env, cooldownMap = keyCooldownUntil) {
  const keys = getConfiguredKeys(env);
  if (keys.length === 0) {
    throw new Error('Chưa cấu hình GEMINI_API_KEY trong biến môi trường');
  }
  const now = Date.now();
  const start = keyCursor % keys.length;
  keyCursor = (keyCursor + 1) % keys.length;

  const rotated = [...keys.slice(start), ...keys.slice(0, start)];
  const ready = rotated.filter((k) => (cooldownMap.get(k) || 0) <= now);
  return ready.length > 0 ? ready : rotated;
}

// Phân loại lỗi Gemini/mạng: lỗi tạm thời được thử lại có giới hạn, hết hạn mức thì xoay key hoặc dừng
function classifyError(error) {
  if (error instanceof TranslationError) return error;
  const status = error?.status || error?.code;
  const msg = String(error?.message || error);
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return new TranslationError('Gemini API đã hết hạn mức (quota)', { quota: true });
  }
  if (
    [500, 502, 503, 504].includes(status) ||
    /ECONNRESET|ENOTFOUND|ETIMEDOUT|fetch failed|timeout|UNAVAILABLE/i.test(msg)
  ) {
    return new TranslationError(`Lỗi kết nối/tạm thời từ Gemini: ${msg}`, { retryable: true });
  }
  return new TranslationError(`Gemini API lỗi: ${msg}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Lọc các thuật ngữ Glossary xuất hiện trong một đoạn hoặc cả lô văn bản.
 */
function filterGlossaryForText(terms, text, sourceLang = 'zh') {
  if (!Array.isArray(terms) || !text) return [];
  const seen = new Set();
  const matched = [];
  for (const term of terms) {
    if (!term?.originalTerm || seen.has(term.originalTerm)) continue;
    const hit = sourceLang === 'en'
      ? new RegExp(`\\b${term.originalTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)
      : text.includes(term.originalTerm);
    if (hit) {
      seen.add(term.originalTerm);
      matched.push(term);
    }
  }
  return matched;
}

function buildGlossarySection(glossary) {
  if (!Array.isArray(glossary) || glossary.length === 0) return '';
  const lines = glossary.map(
    (g) => `- "${g.originalTerm}" -> "${g.vietnameseTerm}" (${g.category}${g.notes ? ': ' + g.notes : ''})`
  );
  return `\nBẢNG THUẬT NGỮ BẮT BUỘC TUÂN THỦ:\n${lines.join('\n')}\n(Yêu cầu: Dịch chuẩn xác các tên riêng/thuật ngữ trên đúng từ điển, bảo đảm nhất quán toàn văn bản).\n`;
}

async function generateWithRotation(requestFactory, options = {}) {
  const env = options.env || process.env;
  const cooldownMap = options.cooldownMap || keyCooldownUntil;
  const keys = pickOrderedKeys(env, cooldownMap);
  const maxRetries = Number(options.maxRetries ?? env.AI_MAX_RETRIES ?? 2);
  const clientFactory = options.clientFactory || createGeminiClient;
  const wait = options.sleep || sleep;
  let lastError;

  for (const apiKey of keys) {
    const ai = clientFactory(apiKey);
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await ai.models.generateContent(requestFactory());
        const output = (response.text || '').trim();
        if (!output) {
          throw new TranslationError('Gemini trả về phản hồi rỗng', { retryable: true });
        }
        return output;
      } catch (err) {
        lastError = classifyError(err);
        if (lastError.quota) {
          cooldownMap.set(apiKey, Date.now() + 60 * 1000);
          break; // Thử key kế tiếp nếu còn key khác
        }
        if (!lastError.retryable || attempt === maxRetries) break;
        await wait(1000 * 2 ** attempt);
      }
    }
    if (!lastError?.quota && !lastError?.retryable) break;
  }

  throw lastError;
}

/**
 * Chia văn bản thành các đoạn <= maxChars, ưu tiên cắt theo đoạn văn rồi theo câu
 */
function splitIntoSegments(text, maxChars = Number(process.env.AI_SEGMENT_MAX_CHARS) || 1500) {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const pieces = [];
  for (const p of paragraphs) {
    if (p.length <= maxChars) {
      pieces.push(p);
      continue;
    }
    const sentences = p.match(/[^。！？.!?]+[。！？.!?]*["”」』]?\s*/g) || [p];
    let buf = '';
    for (const sentence of sentences) {
      if (buf && (buf + sentence).length > maxChars) {
        pieces.push(buf.trim());
        buf = '';
      }
      if (sentence.length > maxChars) {
        for (let i = 0; i < sentence.length; i += maxChars) {
          const part = sentence.slice(i, i + maxChars);
          if (part.length === maxChars) pieces.push(part.trim());
          else buf += part;
        }
      } else {
        buf += sentence;
      }
    }
    if (buf.trim()) pieces.push(buf.trim());
  }

  const segments = [];
  let cur = '';
  for (const piece of pieces) {
    if (cur && (cur + '\n\n' + piece).length > maxChars) {
      segments.push(cur);
      cur = piece;
    } else {
      cur = cur ? cur + '\n\n' + piece : piece;
    }
  }
  if (cur) segments.push(cur);
  return segments;
}

const DEFAULT_BATCH_MAX_CHARS = 8000;

/**
 * Gom các đoạn thành từng lô không vượt quá maxBatchChars để tiết kiệm lượt gọi API
 */
function packSegmentsIntoBatches(segments, maxBatchChars = Number(process.env.AI_BATCH_MAX_CHARS) || DEFAULT_BATCH_MAX_CHARS) {
  if (!Array.isArray(segments) || segments.length === 0) return [];
  const limit = Math.max(500, Number(maxBatchChars) || DEFAULT_BATCH_MAX_CHARS);
  const batches = [];
  let current = [];
  let currentChars = 0;

  for (const segment of segments) {
    const len = (segment.originalText || '').length;
    if (current.length > 0 && currentChars + len > limit) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(segment);
    currentChars += len;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/**
 * Trích phần đuôi bản dịch trước đó để giữ mạch xưng hô giữa các batch mà không tốn nhiều token
 */
function extractContextTail(text, maxChars = 420) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxChars) return normalized;
  const slice = normalized.slice(-maxChars);
  const firstSpace = slice.indexOf(' ');
  const cleanTail = firstSpace > 0 && firstSpace < slice.length - 40
    ? slice.slice(firstSpace + 1).trim()
    : slice.trim();
  return `...${cleanTail}`;
}

function buildRollingContext({ novelTitle = '', novelDescription = '', previousTranslatedTail = '' } = {}) {
  const parts = [];
  if (novelTitle) {
    const desc = String(novelDescription || '').replace(/\s+/g, ' ').trim().slice(0, 220);
    parts.push(`Truyện: ${novelTitle}.${desc ? ` ${desc}` : ''}`);
  }
  const tail = extractContextTail(previousTranslatedTail);
  if (tail) {
    parts.push(`Đoạn liền trước đã dịch (CHỈ ĐỂ THAM KHẢO XƯNG HÔ VÀ MẠCH VĂN, TUYỆT ĐỐI KHÔNG DỊCH LẠI): "${tail}"`);
  }
  return parts.join('\n');
}

/**
 * Tách kết quả JSON batch trả về từ Gemini và đối chiếu đủ số lượng đoạn
 */
function parseBatchTranslations(rawText, expectedCount) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new TranslationError('Gemini batch trả về JSON không hợp lệ', { retryable: true });
  }

  const list = Array.isArray(parsed) ? parsed : parsed?.translations;
  if (!Array.isArray(list)) {
    throw new TranslationError('Thiếu danh sách translations trong phản hồi batch', { retryable: true });
  }

  const byIndex = new Map();
  for (const item of list) {
    const idx = Number(item?.index);
    const text = String(item?.translatedText ?? item?.text ?? '').trim();
    if (Number.isInteger(idx) && idx >= 0 && idx < expectedCount && text) {
      byIndex.set(idx, text);
    }
  }

  if (byIndex.size < expectedCount) {
    throw new TranslationError(
      `Phản hồi batch thiếu đoạn (${byIndex.size}/${expectedCount})`,
      { retryable: true }
    );
  }

  return Array.from({ length: expectedCount }, (_, index) => byIndex.get(index));
}

async function translateChapterText({
  text,
  sourceLang = 'zh',
  targetLang = 'vi',
  style = DEFAULT_STYLE,
  context = '',
  glossary = [],
  reviewFeedback = '',
}) {
  const fromLang = LANG_NAMES[sourceLang] || sourceLang;
  const toLang = LANG_NAMES[targetLang] || targetLang;
  const styleGuide = STYLE_GUIDES[style] || STYLE_GUIDES[DEFAULT_STYLE];
  const glossarySection = buildGlossarySection(glossary);
  const feedbackSection = reviewFeedback
    ? `\nLƯU Ý KHẮC PHỤC LỖI TỪ LẦN DỊCH TRƯỚC (BẮT BUỘC SỬA ĐÚNG):\n${reviewFeedback}\n`
    : '';

  const prompt = `Bạn là một dịch giả tiểu thuyết chuyên nghiệp. Hãy dịch văn bản sau từ ${fromLang} sang ${toLang}.
Yêu cầu:
- Phong cách dịch: ${styleGuide}.
- Bản dịch phải mượt mà, mang văn phong tiểu thuyết, không dịch thô kiểu máy móc.
- Giữ nguyên cấu trúc phân đoạn, lời thoại nhân vật, đại từ xưng hô thống nhất với ngữ cảnh liền trước (nếu có) và tuyệt đối không dịch lại phần tham khảo.
${context ? `- Ngữ cảnh truyện:\n${context}` : ''}
${glossarySection}${feedbackSection}
Nội dung gốc:
${text}

Chỉ trả về nội dung đã dịch, không kèm lời giải thích hay ghi chú phụ.`;

  return generateWithRotation(() => ({
    model: GEMINI_MODEL,
    contents: prompt,
  }));
}

/**
 * Dịch một lô nhiều đoạn trong 1 request Gemini JSON duy nhất
 */
async function translateSegmentBatch({
  segments,
  sourceLang = 'zh',
  targetLang = 'vi',
  style = DEFAULT_STYLE,
  context = '',
  glossary = [],
}) {
  if (!Array.isArray(segments) || segments.length === 0) return [];
  if (segments.length === 1) {
    const single = await translateChapterText({
      text: segments[0].originalText,
      sourceLang,
      targetLang,
      style,
      context,
      glossary,
    });
    return [single];
  }

  const fromLang = LANG_NAMES[sourceLang] || sourceLang;
  const toLang = LANG_NAMES[targetLang] || targetLang;
  const styleGuide = STYLE_GUIDES[style] || STYLE_GUIDES[DEFAULT_STYLE];
  const glossarySection = buildGlossarySection(glossary);

  const payload = segments.map((segment, index) => ({
    index,
    text: segment.originalText,
  }));

  const prompt = `Bạn là một dịch giả tiểu thuyết chuyên nghiệp. Hãy dịch toàn bộ danh sách các đoạn sau từ ${fromLang} sang ${toLang} theo đúng mạch truyện liền mạch.
Yêu cầu:
- Phong cách dịch: ${styleGuide}.
- Giữ xưng hô, đại từ nhân xưng và mạch truyện nhất quán giữa các đoạn và với phần ngữ cảnh liền trước (nếu có); tuyệt đối không dịch lại phần tham khảo.
- Trả về đúng một JSON object có khóa "translations" là mảng gồm đủ ${segments.length} phần tử theo thứ tự { "index": số nguyên, "translatedText": chuỗi đã dịch }.
${context ? `- Ngữ cảnh truyện:\n${context}` : ''}
${glossarySection}
Danh sách các đoạn cần dịch (JSON):
${JSON.stringify(payload)}`;

  const rawText = await generateWithRotation(() => ({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
    },
  }));

  return parseBatchTranslations(rawText, segments.length);
}

async function testGeminiConnection() {
  return generateWithRotation(() => ({
    model: GEMINI_MODEL,
    contents: 'Xin chào, hãy trả lời ngắn gọn: Sẵn sàng hỗ trợ NovelVerse AI.',
  }));
}

module.exports = {
  DEFAULT_BATCH_MAX_CHARS,
  STYLE_GUIDES,
  TranslationError,
  buildRollingContext,
  classifyError,
  extractContextTail,
  filterGlossaryForText,
  generateWithRotation,
  getConfiguredKeys,
  packSegmentsIntoBatches,
  parseBatchTranslations,
  splitIntoSegments,
  translateChapterText,
  translateSegmentBatch,
  testGeminiConnection,
};
