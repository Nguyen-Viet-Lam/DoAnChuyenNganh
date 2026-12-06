const TRANSLATION_MODES = ['gemini', 'hybrid', 'local'];

function getLocalAiUrl() {
  return String(process.env.LOCAL_AI_URL || '').trim().replace(/\/+$/, '');
}

/**
 * Kiểm tra trạng thái Python AI Worker (không ném lỗi nếu chưa bật service local)
 */
async function getLocalAiStatus() {
  const baseUrl = getLocalAiUrl();
  if (!baseUrl) {
    return {
      configured: false,
      online: false,
      ready: false,
      model: null,
      device: null,
      reason: 'Chưa cấu hình LOCAL_AI_URL trong backend/.env',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    if (!response.ok) {
      return {
        configured: true,
        online: false,
        ready: false,
        model: null,
        device: null,
        reason: `Local AI trả về HTTP ${response.status}`,
      };
    }
    const data = await response.json();
    return {
      configured: true,
      online: true,
      ready: Boolean(data?.ready),
      model: data?.model || 'unloaded',
      device: data?.device || 'cpu',
      reason: data?.message || (data?.ready ? 'Sẵn sàng' : 'Chưa nạp trọng số model'),
    };
  } catch (error) {
    return {
      configured: true,
      online: false,
      ready: false,
      model: null,
      device: null,
      reason: error?.name === 'AbortError' ? 'Hết thời gian kết nối Local AI' : 'Local AI chưa khởi chạy',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Gọi Python FastAPI Local Worker theo chuẩn hợp đồng chung
 */
async function translateWithLocalAi({
  segments,
  sourceLang = 'zh',
  targetLang = 'vi',
  style = 'natural',
  glossary = [],
}) {
  const baseUrl = getLocalAiUrl();
  if (!baseUrl) {
    throw new Error('Chưa cấu hình LOCAL_AI_URL');
  }
  if (!Array.isArray(segments) || segments.length === 0) return [];

  const timeout = Number(process.env.LOCAL_AI_TIMEOUT_MS) || 30000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(`${baseUrl}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        sourceLang,
        targetLang,
        style,
        glossary: glossary.map((g) => ({
          originalTerm: g.originalTerm,
          vietnameseTerm: g.vietnameseTerm,
        })),
        segments: segments.map((s, index) => ({
          index,
          id: s.id,
          text: s.originalText,
        })),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.detail || data?.message || `Local AI lỗi HTTP ${response.status}`);
    }

    const list = Array.isArray(data?.translations) ? data.translations : [];
    const byIndex = new Map();
    for (const item of list) {
      const idx = Number(item?.index);
      const translatedText = String(item?.translatedText || '').trim();
      if (Number.isInteger(idx) && translatedText) {
        byIndex.set(idx, translatedText);
      }
    }

    if (byIndex.size < segments.length) {
      throw new Error(`Local AI chỉ trả về ${byIndex.size}/${segments.length} đoạn`);
    }

    return segments.map((_, index) => byIndex.get(index));
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  TRANSLATION_MODES,
  getLocalAiUrl,
  getLocalAiStatus,
  translateWithLocalAi,
};

