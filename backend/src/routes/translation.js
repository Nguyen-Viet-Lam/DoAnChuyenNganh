const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const {
  STYLE_GUIDES,
  filterGlossaryForText,
  getConfiguredKeys,
  packSegmentsIntoBatches,
  splitIntoSegments,
  translateChapterText,
  translateSegmentBatch,
} = require('../services/geminiService');
const {
  TRANSLATION_MODES,
  getLocalAiStatus,
  translateWithLocalAi,
} = require('../services/localAiService');
const {
  DEFAULT_WEIGHTS,
  QUALITY_PROFILES,
  partitionByQuality,
} = require('../services/qualityGateService');
const {
  getChapterMutationBlock,
  refreshChapter,
  summarizeSegments,
} = require('../services/chapterStateService');
const { runQaForChapter } = require('../services/qaService');
const { canAccessWorkspace, canManageContent } = require('../utils/permissions');
const { prepareTranslatedText } = require('../utils/textNormalization');

const router = express.Router();

const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 30;
const MAX_SEGMENTS_PER_REQUEST = Number(process.env.AI_MAX_SEGMENTS_PER_REQUEST) || 20;
const MAX_CHAPTER_CHARS = Number(process.env.AI_MAX_CHAPTER_CHARS) || 50000;
const STALE_TRANSLATING_MS = 5 * 60 * 1000;

const userQuotaQueues = new Map();

function withUserQuotaLock(userId, task) {
  const previous = userQuotaQueues.get(userId) || Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  const cleanup = next.finally(() => {
    if (userQuotaQueues.get(userId) === cleanup) {
      userQuotaQueues.delete(userId);
    }
  });
  userQuotaQueues.set(userId, cleanup);
  return next;
}

async function consumeBatchWithQuota(chunk, chapter, userId, style) {
  return withUserQuotaLock(userId, async () => {
    if ((await usedToday(userId)) >= DAILY_LIMIT) {
      return {
        ok: false,
        count: 0,
        calls: 0,
        error: Object.assign(new Error(`Đã đạt giới hạn ${DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
      };
    }
    return translateGeminiBatch(chunk, chapter, userId, style);
  });
}

const novelSelect = {
  id: true,
  uploaderId: true,
  title: true,
  sourceLanguage: true,
  targetLanguage: true,
  description: true,
  glossaryTerms: {
    select: {
      originalTerm: true,
      vietnameseTerm: true,
      category: true,
      notes: true,
    },
  },
  members: { select: { userId: true, role: true } },
};

async function usedToday(userId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return prisma.aiUsageLog.count({ where: { userId, createdAt: { gte: start } } });
}

async function loadChapter(id) {
  return prisma.chapter.findUnique({ where: { id }, include: { novel: { select: novelSelect } } });
}

async function markBatchProcessing(segments) {
  if (!segments.length) return;
  await prisma.chapterSegment.updateMany({
    where: { id: { in: segments.map((s) => s.id) } },
    data: { status: 'PROCESSING', attempts: { increment: 1 }, errorMessage: null },
  });
}

async function saveTranslatedBatch(segments, translatedTexts, userId, chapterId, logUsage = true, metadata = {}) {
  const normalizedTexts = translatedTexts.map(prepareTranslatedText);
  const normalizedLocalCandidates = metadata.localCandidates?.map(prepareTranslatedText);
  const normalizedGeminiCandidates = metadata.geminiCandidates?.map(prepareTranslatedText);
  const ops = segments.map((segment, index) => (
    prisma.chapterSegment.update({
      where: { id: segment.id },
      data: {
        translatedText: normalizedTexts[index],
        status: 'COMPLETED',
        needsReview: Boolean(metadata.needsReview),
        errorMessage: null,
        translationSource: metadata.source || undefined,
        localCandidate: normalizedLocalCandidates?.[index] || undefined,
        geminiCandidate: normalizedGeminiCandidates?.[index] || undefined,
        qualityScore: metadata.evaluations?.[index]?.score,
        qualityDetails: metadata.evaluations?.[index] || undefined,
      },
    })
  ));
  if (logUsage && segments.length > 0) {
    ops.push(
      prisma.aiUsageLog.create({
        data: { userId, chapterId, segmentId: segments[0].id, success: true },
      })
    );
  }
  await prisma.$transaction(ops);
}

async function markBatchFailed(segments, errorMessage, userId, chapterId, logUsage = true) {
  if (!segments.length) return;
  const ops = [
    prisma.chapterSegment.updateMany({
      where: { id: { in: segments.map((s) => s.id) } },
      data: { status: 'FAILED', errorMessage },
    }),
  ];
  if (logUsage) {
    ops.push(
      prisma.aiUsageLog.create({
        data: { userId, chapterId, segmentId: segments[0].id, success: false },
      })
    );
  }
  await prisma.$transaction(ops);
}

// Dịch lẻ từng đoạn (dùng cho dịch lại 1 đoạn hoặc fallback khi batch JSON bị sai cấu trúc)
async function translateSegment(segment, chapter, userId, style) {
  await markBatchProcessing([segment]);
  try {
    const relevantGlossary = filterGlossaryForText(
      chapter.novel?.glossaryTerms || [],
      segment.originalText,
      chapter.novel.sourceLanguage
    );
    let translated;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await translateChapterText({
          text: segment.originalText,
          sourceLang: chapter.novel.sourceLanguage,
          targetLang: chapter.novel.targetLanguage,
          style,
          context: `Truyện: ${chapter.novel.title}. ${chapter.novel.description || ''}`,
          glossary: relevantGlossary,
        });
        translated = prepareTranslatedText(raw);
        break;
      } catch (error) {
        if (error.code !== 'INVALID_TRANSLATION_TEXT' || attempt === 1) throw error;
      }
    }
    await saveTranslatedBatch([segment], [translated], userId, chapter.id, true, {
      source: 'GEMINI',
      geminiCandidates: [translated],
    });
    return { ok: true };
  } catch (err) {
    await markBatchFailed([segment], err.message, userId, chapter.id, true);
    return { ok: false, error: err };
  }
}

// Dịch 1 lô nhiều đoạn qua Gemini trong 1 request; fallback tách lẻ nếu AI lệch format JSON
async function translateGeminiBatch(segments, chapter, userId, style) {
  await markBatchProcessing(segments);
  const combinedText = segments.map((s) => s.originalText).join('\n');
  const relevantGlossary = filterGlossaryForText(
    chapter.novel?.glossaryTerms || [],
    combinedText,
    chapter.novel.sourceLanguage
  );

  try {
    let translatedList;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const rawList = await translateSegmentBatch({
          segments,
          sourceLang: chapter.novel.sourceLanguage,
          targetLang: chapter.novel.targetLanguage,
          style,
          context: `Truyện: ${chapter.novel.title}. ${chapter.novel.description || ''}`,
          glossary: relevantGlossary,
        });
        translatedList = rawList.map(prepareTranslatedText);
        break;
      } catch (error) {
        if (error.code !== 'INVALID_TRANSLATION_TEXT' || attempt === 1) throw error;
      }
    }
    await saveTranslatedBatch(segments, translatedList, userId, chapter.id, true, {
      source: 'GEMINI',
      geminiCandidates: translatedList,
    });
    return { ok: true, count: segments.length, calls: 1 };
  } catch (batchErr) {
    // Nếu lỗi quota/mạng thì dừng ngay; chỉ fallback tách lẻ khi lỗi format batch trên > 1 đoạn
    const isFormatIssue = segments.length > 1 && !batchErr.quota && /JSON|translations|thiếu đoạn/i.test(batchErr.message);
    if (!isFormatIssue) {
      await markBatchFailed(segments, batchErr.message, userId, chapter.id, true);
      return { ok: false, error: batchErr, count: 0, calls: 1 };
    }

    let translatedCount = 0;
    let calls = 0;
    for (const seg of segments) {
      if ((await usedToday(userId)) >= DAILY_LIMIT) {
        return {
          ok: false,
          count: translatedCount,
          calls,
          error: Object.assign(new Error(`Đã đạt giới hạn ${DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
        };
      }
      calls += 1;
      const single = await translateSegment(seg, chapter, userId, style);
      if (!single.ok) {
        return { ok: false, error: single.error, count: translatedCount, calls };
      }
      translatedCount += 1;
    }
    return { ok: true, count: translatedCount, calls };
  }
}

router.get('/translation/styles', (req, res) => {
  res.json({ data: Object.keys(STYLE_GUIDES) });
});

router.get('/translation/usage', authenticate, async (req, res) => {
  try {
    const used = await usedToday(req.user.sub);
    return res.json({ data: { used, limit: DAILY_LIMIT, remaining: Math.max(DAILY_LIMIT - used, 0) } });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tải thống kê lượt gọi AI' });
  }
});

// Báo cáo khả năng dịch hiện có (Batch Gemini, Multi-key, trạng thái Python Local AI)
router.get('/translation/capabilities', authenticate, async (req, res) => {
  const localAi = await getLocalAiStatus();
  return res.json({
    data: {
      styles: Object.keys(STYLE_GUIDES),
      modes: TRANSLATION_MODES,
      defaultMode: 'gemini',
      batchMaxChars: Number(process.env.AI_BATCH_MAX_CHARS) || 4000,
      geminiKeyCount: getConfiguredKeys().length,
      localAi,
      qualityGate: {
        algorithmVersion: 'quality-gate-v1',
        weights: DEFAULT_WEIGHTS,
        profiles: QUALITY_PROFILES,
        defaultProfile: 'balanced',
      },
    },
  });
});

router.get('/chapters/:id/segments', authenticate, async (req, res) => {
  try {
    const chapter = await loadChapter(req.params.id);
    if (!chapter) return res.status(404).json({ message: 'Không tìm thấy chương' });
    if (!canAccessWorkspace(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem bản dịch của chương này' });
    }
    const segments = await prisma.chapterSegment.findMany({
      where: { chapterId: chapter.id },
      orderBy: { orderIndex: 'asc' },
    });
    return res.json({ chapterStatus: chapter.status, progress: summarizeSegments(segments), data: segments });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi tải các đoạn dịch' });
  }
});

async function executeTranslationBatchGroup({ batch, chapter, userId, style, mode, qualityProfile }) {
  let localSegments = [];
  let geminiSegments = [];
  let localTranslated = 0;
  let geminiTranslated = 0;
  let geminiCalls = 0;
  let fallbackUsed = false;
  let stopError = null;
  let qualityAccepted = 0;
  let qualityEscalated = 0;

  if (mode === 'local') {
    const localStatus = await getLocalAiStatus();
    if (!localStatus.ready) {
      return {
        localUnavailable: localStatus.reason,
        localTranslated, geminiTranslated, geminiCalls, fallbackUsed, stopError, qualityAccepted, qualityEscalated,
      };
    }
    localSegments = batch;
  } else if (mode === 'hybrid') {
    const localStatus = await getLocalAiStatus();
    if (localStatus.ready) {
      localSegments = batch;
    } else {
      fallbackUsed = true;
      geminiSegments = batch;
    }
  } else {
    geminiSegments = batch;
  }

  if (localSegments.length > 0) {
    await markBatchProcessing(localSegments);
    try {
      const localOutputs = (await translateWithLocalAi({
        segments: localSegments,
        sourceLang: chapter.novel.sourceLanguage,
        targetLang: chapter.novel.targetLanguage,
        style,
        glossary: chapter.novel.glossaryTerms || [],
      })).map(prepareTranslatedText);
      if (mode === 'hybrid') {
        const gate = partitionByQuality(localSegments, localOutputs, {
          profile: qualityProfile,
          glossaryTerms: chapter.novel.glossaryTerms || [],
          sourceLanguage: chapter.novel.sourceLanguage,
          targetLanguage: chapter.novel.targetLanguage,
        });
        await prisma.$transaction(localSegments.map((segment, index) => prisma.chapterSegment.update({
          where: { id: segment.id },
          data: {
            localCandidate: localOutputs[index],
            qualityScore: gate.evaluations.get(segment.id).score,
            qualityDetails: gate.evaluations.get(segment.id),
            translationSource: 'LOCAL_CANDIDATE',
          },
        })));

        if (gate.accepted.length > 0) {
          await saveTranslatedBatch(
            gate.accepted.map((item) => item.segment),
            gate.accepted.map((item) => item.translatedText),
            userId,
            chapter.id,
            false,
            {
              source: 'LOCAL',
              localCandidates: gate.accepted.map((item) => item.translatedText),
              evaluations: gate.accepted.map((item) => item.evaluation),
            }
          );
        }
        geminiSegments = gate.needsGemini.map((item) => item.segment);
        qualityAccepted = gate.accepted.length;
        qualityEscalated = gate.needsGemini.length;
        localTranslated = gate.accepted.length;
      } else {
        await saveTranslatedBatch(localSegments, localOutputs, userId, chapter.id, false, {
          source: 'LOCAL',
          localCandidates: localOutputs,
        });
        localTranslated = localSegments.length;
      }
    } catch (localErr) {
      if (mode === 'hybrid') {
        fallbackUsed = true;
        geminiSegments = [...localSegments, ...geminiSegments].sort((a, b) => a.orderIndex - b.orderIndex);
      } else {
        await markBatchFailed(localSegments, localErr.message, userId, chapter.id, false);
        stopError = localErr;
      }
    }
  }

  if (!stopError && geminiSegments.length > 0) {
    const packedBatches = packSegmentsIntoBatches(geminiSegments);
    for (const chunk of packedBatches) {
      const result = await consumeBatchWithQuota(chunk, chapter, userId, style);
      geminiCalls += result.calls;
      geminiTranslated += result.count;
      if (!result.ok) {
        stopError = result.error;
        break;
      }
    }
  }

  return {
    localUnavailable: null,
    localTranslated, geminiTranslated, geminiCalls, fallbackUsed, stopError, qualityAccepted, qualityEscalated,
  };
}

/**
 * Dịch chương thông minh:
 * - async=true: khóa TRANSLATING, trả HTTP 202 ngay và dịch nền toàn bộ các đoạn còn lại
 * - async=false (mặc định tương thích API cũ): dịch đồng bộ tối đa MAX_SEGMENTS_PER_REQUEST đoạn
 */
router.post('/chapters/:id/translate', authenticate, async (req, res) => {
  const {
    style: requestedStyle = 'natural',
    resegment = false,
    mode = 'gemini',
    qualityProfile = 'balanced',
    async: runAsync = false,
  } = req.body || {};
  const style = requestedStyle === 'literary' ? 'natural' : requestedStyle;
  if (!STYLE_GUIDES[style]) {
    return res.status(400).json({ message: `Phong cách không hợp lệ. Chọn: ${Object.keys(STYLE_GUIDES).join(', ')}` });
  }
  if (!TRANSLATION_MODES.includes(mode)) {
    return res.status(400).json({ message: `Chế độ dịch không hợp lệ. Chọn: ${TRANSLATION_MODES.join(', ')}` });
  }

  if (!QUALITY_PROFILES[qualityProfile]) {
    return res.status(400).json({ message: `Quality profile khong hop le. Chon: ${Object.keys(QUALITY_PROFILES).join(', ')}` });
  }

  try {
    const chapter = await loadChapter(req.params.id);
    if (!chapter) return res.status(404).json({ message: 'Không tìm thấy chương' });
    if (!canManageContent(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền thực hiện dịch chương này' });
    }
    const mutationBlock = getChapterMutationBlock(chapter.status);
    if (mutationBlock) return res.status(409).json({ message: mutationBlock });
    if (!chapter.originalContent?.trim()) {
      return res.status(400).json({ message: 'Chương chưa có nội dung gốc để dịch' });
    }
    if (chapter.originalContent.length > MAX_CHAPTER_CHARS) {
      return res.status(413).json({ message: `Chương vượt quá giới hạn ${MAX_CHAPTER_CHARS} ký tự` });
    }

    const staleCutoff = new Date(Date.now() - STALE_TRANSLATING_MS);
    const lock = await prisma.chapter.updateMany({
      where: {
        id: chapter.id,
        status: { notIn: ['REVIEWED', 'PUBLISHED'] },
        OR: [{ status: { not: 'TRANSLATING' } }, { updatedAt: { lt: staleCutoff } }],
      },
      data: { status: 'TRANSLATING', translationStyle: style },
    });
    if (lock.count === 0) {
      return res.status(409).json({ message: 'Chương đang được dịch, vui lòng chờ' });
    }

    let lockOwned = true;
    try {
      let segments = await prisma.chapterSegment.findMany({
        where: { chapterId: chapter.id },
        orderBy: { orderIndex: 'asc' },
      });
      if (resegment || segments.length === 0) {
        const parts = splitIntoSegments(chapter.originalContent);
        await prisma.$transaction([
          prisma.chapterSegment.deleteMany({ where: { chapterId: chapter.id } }),
          prisma.chapterSegment.createMany({
            data: parts.map((originalText, orderIndex) => ({ chapterId: chapter.id, orderIndex, originalText })),
          }),
        ]);
        segments = await prisma.chapterSegment.findMany({
          where: { chapterId: chapter.id },
          orderBy: { orderIndex: 'asc' },
        });
      }

      const todo = segments.filter((s) => s.status !== 'COMPLETED');
      if (todo.length === 0) {
        const state = await refreshChapter(chapter.id);
        lockOwned = false;
        return res.json({ message: 'Tất cả các đoạn đã được dịch', progress: state.summary, data: state.chapter });
      }

      if (runAsync) {
        if (mode === 'local') {
          const localStatus = await getLocalAiStatus();
          if (!localStatus.ready) {
            await refreshChapter(chapter.id);
            lockOwned = false;
            return res.status(503).json({
              code: 'LOCAL_AI_UNAVAILABLE',
              message: `Local AI chưa sẵn sàng (${localStatus.reason}). Hãy bật ai-worker hoặc chuyển sang Gemini Batch / Hybrid.`,
            });
          }
        } else if ((await usedToday(req.user.sub)) >= DAILY_LIMIT) {
          await refreshChapter(chapter.id);
          lockOwned = false;
          return res.status(429).json({
            code: 'AI_QUOTA_EXHAUSTED',
            message: `Đã đạt giới hạn ${DAILY_LIMIT} lượt gọi AI trong ngày`,
          });
        }

        lockOwned = false;
        const userId = req.user.sub;
        setImmediate(async () => {
          try {
            for (let offset = 0; offset < todo.length; offset += MAX_SEGMENTS_PER_REQUEST) {
              const wave = todo.slice(offset, offset + MAX_SEGMENTS_PER_REQUEST);
              const waveResult = await executeTranslationBatchGroup({
                batch: wave, chapter, userId, style, mode, qualityProfile,
              });
              if (waveResult.localUnavailable || waveResult.stopError) break;
            }
          } catch {
            // Đảm bảo khối finally luôn giải phóng trạng thái TRANSLATING
          } finally {
            await refreshChapter(chapter.id).catch(() => undefined);
            await runQaForChapter(chapter.id).catch(() => undefined);
          }
        });

        return res.status(202).json({
          async: true,
          message: `Đã bắt đầu dịch nền ${todo.length} đoạn. Tiến độ sẽ tự động cập nhật.`,
          progress: summarizeSegments(segments),
          data: { ...chapter, status: 'TRANSLATING', translationStyle: style },
        });
      }

      const batch = todo.slice(0, MAX_SEGMENTS_PER_REQUEST);
      const outcome = await executeTranslationBatchGroup({
        batch, chapter, userId: req.user.sub, style, mode, qualityProfile,
      });

      if (outcome.localUnavailable) {
        await refreshChapter(chapter.id);
        lockOwned = false;
        return res.status(503).json({
          code: 'LOCAL_AI_UNAVAILABLE',
          message: `Local AI chưa sẵn sàng (${outcome.localUnavailable}). Hãy bật ai-worker hoặc chuyển sang Gemini Batch / Hybrid.`,
        });
      }

      const state = await refreshChapter(chapter.id);
      await runQaForChapter(chapter.id);
      lockOwned = false;
      const updated = state.chapter;
      const progress = state.summary;

      if (outcome.stopError) {
        return res.status(outcome.stopError.quota ? 429 : 502).json({
          code: outcome.stopError.quota ? 'AI_QUOTA_EXHAUSTED' : 'AI_TRANSLATION_INTERRUPTED',
          message: `Dịch bị gián đoạn: ${outcome.stopError.message}. Gọi lại để tiếp tục từ các đoạn còn lại`,
          progress,
          stats: {
            mode,
            qualityProfile,
            localTranslated: outcome.localTranslated,
            geminiTranslated: outcome.geminiTranslated,
            geminiCalls: outcome.geminiCalls,
            fallbackUsed: outcome.fallbackUsed,
            qualityAccepted: outcome.qualityAccepted,
            qualityEscalated: outcome.qualityEscalated,
          },
          data: updated,
        });
      }

      const detailParts = [];
      if (outcome.localTranslated > 0) detailParts.push(`Local AI: ${outcome.localTranslated} đoạn`);
      if (outcome.geminiTranslated > 0) detailParts.push(`Gemini Batch: ${outcome.geminiTranslated} đoạn (${outcome.geminiCalls} lượt key)`);
      if (outcome.fallbackUsed) detailParts.push('Local chưa bật -> tự chuyển Gemini');
      const detailSuffix = detailParts.length ? ` [${detailParts.join(' · ')}]` : '';

      return res.json({
        message: progress.completed < progress.total
          ? `Đã dịch ${outcome.localTranslated + outcome.geminiTranslated} đoạn, còn ${progress.total - progress.completed} đoạn.${detailSuffix}`
          : `Dịch chương hoàn tất.${detailSuffix}`,
        progress,
        stats: {
          mode,
          qualityProfile,
          localTranslated: outcome.localTranslated,
          geminiTranslated: outcome.geminiTranslated,
          geminiCalls: outcome.geminiCalls,
          fallbackUsed: outcome.fallbackUsed,
          qualityAccepted: outcome.qualityAccepted,
          qualityEscalated: outcome.qualityEscalated,
        },
        data: updated,
      });
    } finally {
      if (lockOwned) {
        await refreshChapter(chapter.id).catch(() => undefined);
      }
    }
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi xử lý dịch chương' });
  }
});

// Dịch lại một đoạn được chọn
router.post('/segments/:id/retranslate', authenticate, async (req, res) => {
  const requestedStyle = req.body?.style;
  const style = requestedStyle === 'literary' ? 'natural' : requestedStyle;
  if (style && !STYLE_GUIDES[style]) {
    return res.status(400).json({ message: 'Phong cách dịch không hợp lệ' });
  }

  try {
    const segment = await prisma.chapterSegment.findUnique({ where: { id: req.params.id } });
    if (!segment) return res.status(404).json({ message: 'Không tìm thấy đoạn' });

    const chapter = await loadChapter(segment.chapterId);
    if (!canManageContent(chapter.novel, req.user)) {
      return res.status(403).json({ message: 'Bạn không có quyền dịch lại đoạn này' });
    }
    const mutationBlock = getChapterMutationBlock(chapter.status);
    if (mutationBlock) return res.status(409).json({ message: mutationBlock });
    const result = await withUserQuotaLock(req.user.sub, async () => {
      if ((await usedToday(req.user.sub)) >= DAILY_LIMIT) {
        return {
          ok: false,
          error: Object.assign(new Error(`Đã đạt giới hạn ${DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
        };
      }
      return translateSegment(segment, chapter, req.user.sub, style || chapter.translationStyle || 'natural');
    });
    await refreshChapter(chapter.id);
    await runQaForChapter(chapter.id);
    const fresh = await prisma.chapterSegment.findUnique({ where: { id: segment.id } });

    if (!result.ok) {
      return res.status(result.error.quota ? 429 : 502).json({
        code: result.error.quota ? 'AI_QUOTA_EXHAUSTED' : 'AI_TRANSLATION_INTERRUPTED',
        message: 'Dịch lại đoạn thất bại',
        error: result.error.message,
        data: fresh,
      });
    }
    return res.json({ message: 'Đã dịch lại đoạn', data: fresh });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi dịch lại đoạn' });
  }
});

module.exports = router;
