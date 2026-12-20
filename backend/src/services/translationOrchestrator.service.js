const {
  AI_DAILY_LIMIT,
  AI_MAX_CHAPTER_CHARS,
  AI_MAX_SEGMENTS_PER_REQUEST,
  STALE_TRANSLATING_MS,
} = require('../config/ai');
const aiUsageRepository = require('../repositories/aiUsage.repository');
const chapterRepository = require('../repositories/chapter.repository');
const segmentRepository = require('../repositories/segment.repository');
const { createHttpError } = require('../utils/appError');
const { canAccessWorkspace, canManageContent } = require('../utils/permissions');
const { prepareTranslatedText } = require('../utils/textNormalization');
const { getChapterMutationBlock, refreshChapter, summarizeSegments } = require('./chapterStateService');
const {
  DEFAULT_BATCH_MAX_CHARS,
  STYLE_GUIDES,
  buildRollingContext,
  extractContextTail,
  filterGlossaryForText,
  getConfiguredKeys,
  packSegmentsIntoBatches,
  splitIntoSegments,
  translateChapterText,
  translateSegmentBatch,
} = require('./geminiService');
const { TRANSLATION_MODES, getLocalAiStatus, translateWithLocalAi } = require('./localAiService');
const { runQaForChapter } = require('./qaService');
const {
  ALGORITHM_VERSION,
  DEFAULT_WEIGHTS,
  HYBRID_DECISIONS,
  QUALITY_PROFILES,
  evaluateTranslatedBatch,
  evaluateTranslationQuality,
  partitionByQuality,
  resolveHybridComparison,
} = require('./qualityGateService');

function getBatchPacingMs() {
  if (process.env.AI_BATCH_DELAY_MS !== undefined) {
    return Math.max(0, Number(process.env.AI_BATCH_DELAY_MS) || 0);
  }
  if (process.env.NODE_ENV === 'test') return 0;
  return getConfiguredKeys().length <= 1 ? 1200 : 250;
}

const delay = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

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

function buildGeminiSavePayload(segments, geminiTexts, chapter, qualityProfile = 'balanced', localResultsBySegmentId = null) {
  const { evaluations: geminiEvaluations } = evaluateTranslatedBatch(segments, geminiTexts, chapter, qualityProfile);
  const finalTexts = [];
  const needsReviewByIndex = [];
  const evaluations = [];
  const sources = [];
  const localCandidates = [];
  const geminiCandidates = [];

  segments.forEach((segment, index) => {
    const geminiText = geminiTexts[index];
    const geminiEval = geminiEvaluations[index];
    const localEntry = localResultsBySegmentId?.get(segment.id);

    if (localEntry) {
      const comparison = resolveHybridComparison(
        localEntry.candidate,
        localEntry.evaluation,
        geminiText,
        geminiEval
      );
      finalTexts.push(comparison.chosenText);
      needsReviewByIndex.push(comparison.needsReview);
      evaluations.push(comparison.evaluation);
      sources.push(comparison.source);
      localCandidates.push(localEntry.candidate);
      geminiCandidates.push(geminiText);
    } else {
      finalTexts.push(geminiText);
      needsReviewByIndex.push(geminiEval.needsReview);
      evaluations.push({
        ...geminiEval,
        decision: geminiEval.passed ? HYBRID_DECISIONS.GEMINI_SELECTED : HYBRID_DECISIONS.HUMAN_REVIEW_REQUIRED,
      });
      sources.push('GEMINI');
      localCandidates.push(undefined);
      geminiCandidates.push(geminiText);
    }
  });

  return { finalTexts, needsReviewByIndex, evaluations, sources, localCandidates, geminiCandidates };
}

function buildRetranslateFeedback(segment, chapter, qualityProfile = 'balanced') {
  const evaluation = segment.translatedText
    ? evaluateTranslationQuality({
        sourceText: segment.originalText,
        translatedText: segment.translatedText,
        glossaryTerms: chapter.novel?.glossaryTerms || [],
        sourceLanguage: chapter.novel?.sourceLanguage || 'zh',
        targetLanguage: chapter.novel?.targetLanguage || 'vi',
        profile: qualityProfile || segment.qualityDetails?.profile || 'balanced',
      })
    : null;

  if (!evaluation) return '';
  const hints = [];
  const missingTerms = evaluation.metrics?.terminology?.missingTerms || [];
  if (missingTerms.length > 0) {
    const formatted = missingTerms.map((t) => `"${t.originalTerm}" -> "${t.vietnameseTerm}"`).join('; ');
    hints.push(`- Bắt buộc dùng đúng các thuật ngữ Glossary sau: ${formatted}.`);
  }
  const missingNumbers = evaluation.metrics?.entities?.missingNumbers || [];
  if (missingNumbers.length > 0) {
    hints.push(`- Giữ nguyên đầy đủ các số liệu gốc: ${missingNumbers.join(', ')}.`);
  }
  if ((evaluation.reasons || []).includes('CJK_LEAK')) {
    hints.push('- Không được để sót bất kỳ chữ Hán nào trong bản dịch tiếng Việt.');
  }
  if ((evaluation.reasons || []).includes('COVERAGE_OUT_OF_RANGE')) {
    hints.push('- Dịch đầy đủ ý, không lược bỏ câu hoặc diễn giải quá dài làm lệch độ dài.');
  }
  if ((evaluation.reasons || []).includes('MOJIBAKE')) {
    hints.push('- Chỉ xuất văn bản tiếng Việt UTF-8 sạch, không ký tự lỗi mã hóa.');
  }
  if ((evaluation.metrics?.structure?.paragraphDelta || 0) > 0) {
    hints.push('- Giữ đúng số đoạn xuống dòng giống bản gốc.');
  }
  return hints.join('\n');
}

async function translateSingleSegment(
  segment,
  chapter,
  userId,
  style,
  qualityProfile = 'balanced',
  localResultsBySegmentId = null,
  previousTranslatedTail = '',
  reviewFeedback = ''
) {
  await segmentRepository.markSegmentsProcessing([segment]);
  try {
    const relevantGlossary = filterGlossaryForText(
      chapter.novel?.glossaryTerms || [],
      segment.originalText,
      chapter.novel.sourceLanguage
    );
    const context = buildRollingContext({
      novelTitle: chapter.novel.title,
      novelDescription: chapter.novel.description || '',
      previousTranslatedTail,
    });
    let translated;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await translateChapterText({
          text: segment.originalText,
          sourceLang: chapter.novel.sourceLanguage,
          targetLang: chapter.novel.targetLanguage,
          style,
          context,
          glossary: relevantGlossary,
          reviewFeedback,
        });
        translated = prepareTranslatedText(raw);
        break;
      } catch (error) {
        if (error.code !== 'INVALID_TRANSLATION_TEXT' || attempt === 1) throw error;
      }
    }
    const payload = buildGeminiSavePayload([segment], [translated], chapter, qualityProfile, localResultsBySegmentId);
    await segmentRepository.saveTranslatedSegmentsBatch([segment], payload.finalTexts, userId, chapter.id, true, payload);
    return { ok: true, lastTranslatedText: payload.finalTexts[0] || translated };
  } catch (err) {
    await segmentRepository.markSegmentsFailed([segment], err.message, userId, chapter.id, true);
    return { ok: false, error: err };
  }
}

async function translateGeminiBatch(
  segments,
  chapter,
  userId,
  style,
  qualityProfile = 'balanced',
  localResultsBySegmentId = null,
  previousTranslatedTail = ''
) {
  await segmentRepository.markSegmentsProcessing(segments);
  const combinedText = segments.map((s) => s.originalText).join('\n');
  const relevantGlossary = filterGlossaryForText(
    chapter.novel?.glossaryTerms || [],
    combinedText,
    chapter.novel.sourceLanguage
  );
  const context = buildRollingContext({
    novelTitle: chapter.novel.title,
    novelDescription: chapter.novel.description || '',
    previousTranslatedTail,
  });

  try {
    let translatedList;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const rawList = await translateSegmentBatch({
          segments,
          sourceLang: chapter.novel.sourceLanguage,
          targetLang: chapter.novel.targetLanguage,
          style,
          context,
          glossary: relevantGlossary,
        });
        translatedList = rawList.map(prepareTranslatedText);
        break;
      } catch (error) {
        if (error.code !== 'INVALID_TRANSLATION_TEXT' || attempt === 1) throw error;
      }
    }
    const payload = buildGeminiSavePayload(segments, translatedList, chapter, qualityProfile, localResultsBySegmentId);
    await segmentRepository.saveTranslatedSegmentsBatch(segments, payload.finalTexts, userId, chapter.id, true, payload);
    return {
      ok: true,
      count: segments.length,
      calls: 1,
      lastTranslatedText: payload.finalTexts[payload.finalTexts.length - 1] || '',
    };
  } catch (batchErr) {
    const isFormatIssue = segments.length > 1 && !batchErr.quota && /JSON|translations|thiếu đoạn/i.test(batchErr.message);
    if (!isFormatIssue) {
      await segmentRepository.markSegmentsFailed(segments, batchErr.message, userId, chapter.id, true);
      return { ok: false, error: batchErr, count: 0, calls: 1 };
    }

    let translatedCount = 0;
    let calls = 0;
    let fallbackTail = previousTranslatedTail;
    for (const seg of segments) {
      if ((await aiUsageRepository.countAiUsageToday(userId)) >= AI_DAILY_LIMIT) {
        return {
          ok: false,
          count: translatedCount,
          calls,
          error: Object.assign(new Error(`Đã đạt giới hạn ${AI_DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
        };
      }
      calls += 1;
      const single = await translateSingleSegment(
        seg,
        chapter,
        userId,
        style,
        qualityProfile,
        localResultsBySegmentId,
        fallbackTail
      );
      if (!single.ok) {
        return { ok: false, error: single.error, count: translatedCount, calls };
      }
      if (single.lastTranslatedText) {
        fallbackTail = extractContextTail(single.lastTranslatedText);
      }
      translatedCount += 1;
    }
    return { ok: true, count: translatedCount, calls, lastTranslatedText: fallbackTail };
  }
}

async function consumeBatchWithQuota(
  chunk,
  chapter,
  userId,
  style,
  qualityProfile = 'balanced',
  localResultsBySegmentId = null,
  previousTranslatedTail = ''
) {
  return withUserQuotaLock(userId, async () => {
    if ((await aiUsageRepository.countAiUsageToday(userId)) >= AI_DAILY_LIMIT) {
      return {
        ok: false,
        count: 0,
        calls: 0,
        error: Object.assign(new Error(`Đã đạt giới hạn ${AI_DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
      };
    }
    return translateGeminiBatch(
      chunk,
      chapter,
      userId,
      style,
      qualityProfile,
      localResultsBySegmentId,
      previousTranslatedTail
    );
  });
}

async function executeTranslationBatchGroup({
  batch,
  chapter,
  userId,
  style,
  mode,
  qualityProfile,
  initialTail = '',
}) {
  let localSegments = [];
  let geminiSegments = [];
  let localTranslated = 0;
  let geminiTranslated = 0;
  let geminiCalls = 0;
  let fallbackUsed = false;
  let stopError = null;
  let qualityAccepted = 0;
  let qualityEscalated = 0;
  let rollingTail = initialTail;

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

  const localResultsBySegmentId = new Map();
  if (localSegments.length > 0) {
    await segmentRepository.markSegmentsProcessing(localSegments);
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
        await segmentRepository.saveLocalCandidatesBatch(localSegments, localOutputs, gate);

        if (gate.accepted.length > 0) {
          await segmentRepository.saveTranslatedSegmentsBatch(
            gate.accepted.map((item) => item.segment),
            gate.accepted.map((item) => item.translatedText),
            userId,
            chapter.id,
            false,
            {
              source: 'LOCAL',
              localCandidates: gate.accepted.map((item) => item.translatedText),
              evaluations: gate.accepted.map((item) => item.evaluation),
              needsReviewByIndex: gate.accepted.map((item) => item.evaluation.needsReview),
            }
          );
        }
        for (const item of gate.needsGemini) {
          localResultsBySegmentId.set(item.segment.id, {
            candidate: item.localCandidate,
            evaluation: item.localEvaluation,
          });
        }
        geminiSegments = gate.needsGemini.map((item) => item.segment);
        qualityAccepted = gate.accepted.length;
        qualityEscalated = gate.needsGemini.length;
        localTranslated = gate.accepted.length;
      } else {
        const evaluatedLocal = evaluateTranslatedBatch(localSegments, localOutputs, chapter, qualityProfile);
        const localEvaluations = evaluatedLocal.evaluations.map((item) => ({
          ...item,
          decision: item.passed ? HYBRID_DECISIONS.LOCAL_ACCEPTED : HYBRID_DECISIONS.HUMAN_REVIEW_REQUIRED,
        }));
        await segmentRepository.saveTranslatedSegmentsBatch(localSegments, localOutputs, userId, chapter.id, false, {
          source: 'LOCAL',
          localCandidates: localOutputs,
          evaluations: localEvaluations,
          needsReviewByIndex: evaluatedLocal.needsReviewByIndex,
        });
        localTranslated = localSegments.length;
      }
    } catch (localErr) {
      if (mode === 'hybrid') {
        fallbackUsed = true;
        geminiSegments = [...localSegments, ...geminiSegments].sort((a, b) => a.orderIndex - b.orderIndex);
      } else {
        await segmentRepository.markSegmentsFailed(localSegments, localErr.message, userId, chapter.id, false);
        stopError = localErr;
      }
    }
  }

  if (!stopError && geminiSegments.length > 0) {
    if (!rollingTail && geminiSegments[0].orderIndex > 0) {
      const priorSegment = await segmentRepository.findPriorCompletedSegment(
        chapter.id,
        geminiSegments[0].orderIndex
      );
      if (priorSegment?.translatedText) {
        rollingTail = extractContextTail(priorSegment.translatedText);
      }
    }

    const packedBatches = packSegmentsIntoBatches(geminiSegments);
    const pacingMs = getBatchPacingMs();
    for (let idx = 0; idx < packedBatches.length; idx += 1) {
      if (idx > 0 && pacingMs > 0) {
        await delay(pacingMs);
      }
      const chunk = packedBatches[idx];
      const result = await consumeBatchWithQuota(
        chunk,
        chapter,
        userId,
        style,
        qualityProfile,
        localResultsBySegmentId,
        rollingTail
      );
      geminiCalls += result.calls;
      geminiTranslated += result.count;
      if (result.lastTranslatedText) {
        rollingTail = extractContextTail(result.lastTranslatedText);
      }
      if (!result.ok) {
        stopError = result.error;
        break;
      }
    }
  }

  return {
    localUnavailable: null,
    localTranslated,
    geminiTranslated,
    geminiCalls,
    fallbackUsed,
    stopError,
    qualityAccepted,
    qualityEscalated,
    lastTranslatedText: rollingTail,
  };
}

function getAvailableStyles() {
  return Object.keys(STYLE_GUIDES);
}

async function getTranslationUsage(userId) {
  const used = await aiUsageRepository.countAiUsageToday(userId);
  return { used, limit: AI_DAILY_LIMIT, remaining: Math.max(AI_DAILY_LIMIT - used, 0) };
}

async function getTranslationCapabilities() {
  const localAi = await getLocalAiStatus();
  return {
    styles: Object.keys(STYLE_GUIDES),
    modes: TRANSLATION_MODES,
    defaultMode: 'gemini',
    batchMaxChars: Number(process.env.AI_BATCH_MAX_CHARS) || DEFAULT_BATCH_MAX_CHARS,
    maxChapterChars: AI_MAX_CHAPTER_CHARS,
    dailyLimit: AI_DAILY_LIMIT,
    geminiKeyCount: getConfiguredKeys().length,
    localAi,
    qualityGate: {
      algorithmVersion: ALGORITHM_VERSION,
      weights: DEFAULT_WEIGHTS,
      profiles: QUALITY_PROFILES,
      defaultProfile: 'balanced',
    },
  };
}

async function listChapterSegments(chapterId, user) {
  const chapter = await chapterRepository.findChapterForTranslation(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canAccessWorkspace(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền xem bản dịch của chương này');
  }
  const segments = await segmentRepository.findSegmentsByChapterId(chapter.id);
  return {
    chapterStatus: chapter.status,
    progress: summarizeSegments(segments),
    data: segments,
  };
}

async function translateChapter({ chapterId, style, resegment, mode, qualityProfile, runAsync, user }) {
  const chapter = await chapterRepository.findChapterForTranslation(chapterId);
  if (!chapter) {
    throw createHttpError(404, 'Không tìm thấy chương');
  }
  if (!canManageContent(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền thực hiện dịch chương này');
  }
  const mutationBlock = getChapterMutationBlock(chapter.status);
  if (mutationBlock) {
    throw createHttpError(409, mutationBlock);
  }
  if (!chapter.originalContent?.trim()) {
    throw createHttpError(400, 'Chương chưa có nội dung gốc để dịch');
  }
  if (chapter.originalContent.length > AI_MAX_CHAPTER_CHARS) {
    throw createHttpError(413, `Chương vượt quá giới hạn ${AI_MAX_CHAPTER_CHARS} ký tự`);
  }

  const staleCutoff = new Date(Date.now() - STALE_TRANSLATING_MS);
  const lock = await chapterRepository.acquireTranslatingLock({
    chapterId: chapter.id,
    style,
    staleCutoff,
  });
  if (lock.count === 0) {
    throw createHttpError(409, 'Chương đang được dịch, vui lòng chờ');
  }

  let lockOwned = true;
  try {
    let segments = await segmentRepository.findSegmentsByChapterId(chapter.id);
    if (resegment || segments.length === 0) {
      const parts = splitIntoSegments(chapter.originalContent);
      segments = await segmentRepository.replaceChapterSegments(chapter.id, parts);
    }

    const todo = segments.filter((s) => s.status !== 'COMPLETED');
    if (todo.length === 0) {
      const state = await refreshChapter(chapter.id);
      lockOwned = false;
      return {
        status: 200,
        body: { message: 'Tất cả các đoạn đã được dịch', progress: state.summary, data: state.chapter },
      };
    }

    if (runAsync) {
      if (mode === 'local') {
        const localStatus = await getLocalAiStatus();
        if (!localStatus.ready) {
          await refreshChapter(chapter.id);
          lockOwned = false;
          return {
            status: 503,
            body: {
              code: 'LOCAL_AI_UNAVAILABLE',
              message: `Local AI chưa sẵn sàng (${localStatus.reason}). Hãy bật ai-worker hoặc chuyển sang Gemini Batch / Hybrid.`,
            },
          };
        }
      } else if ((await aiUsageRepository.countAiUsageToday(user.sub)) >= AI_DAILY_LIMIT) {
        await refreshChapter(chapter.id);
        lockOwned = false;
        return {
          status: 429,
          body: {
            code: 'AI_QUOTA_EXHAUSTED',
            message: `Đã đạt giới hạn ${AI_DAILY_LIMIT} lượt gọi AI trong ngày`,
          },
        };
      }

      lockOwned = false;
      const userId = user.sub;
      setImmediate(async () => {
        try {
          let rollingTail = '';
          const pacingMs = getBatchPacingMs();
          for (let offset = 0; offset < todo.length; offset += AI_MAX_SEGMENTS_PER_REQUEST) {
            if (offset > 0 && pacingMs > 0) {
              await delay(pacingMs);
            }
            const wave = todo.slice(offset, offset + AI_MAX_SEGMENTS_PER_REQUEST);
            const waveResult = await executeTranslationBatchGroup({
              batch: wave, chapter, userId, style, mode, qualityProfile, initialTail: rollingTail,
            });
            if (waveResult.lastTranslatedText) {
              rollingTail = waveResult.lastTranslatedText;
            }
            if (waveResult.localUnavailable || waveResult.stopError) break;
          }
        } catch {
          // Đảm bảo khối finally luôn giải phóng trạng thái TRANSLATING
        } finally {
          await refreshChapter(chapter.id).catch(() => undefined);
          await runQaForChapter(chapter.id).catch(() => undefined);
        }
      });

      return {
        status: 202,
        body: {
          async: true,
          message: `Đã bắt đầu dịch nền ${todo.length} đoạn. Tiến độ sẽ tự động cập nhật.`,
          progress: summarizeSegments(segments),
          data: { ...chapter, status: 'TRANSLATING', translationStyle: style },
        },
      };
    }

    const batch = todo.slice(0, AI_MAX_SEGMENTS_PER_REQUEST);
    const outcome = await executeTranslationBatchGroup({
      batch, chapter, userId: user.sub, style, mode, qualityProfile,
    });

    if (outcome.localUnavailable) {
      await refreshChapter(chapter.id);
      lockOwned = false;
      return {
        status: 503,
        body: {
          code: 'LOCAL_AI_UNAVAILABLE',
          message: `Local AI chưa sẵn sàng (${outcome.localUnavailable}). Hãy bật ai-worker hoặc chuyển sang Gemini Batch / Hybrid.`,
        },
      };
    }

    const state = await refreshChapter(chapter.id);
    await runQaForChapter(chapter.id);
    lockOwned = false;
    const updated = state.chapter;
    const progress = state.summary;

    if (outcome.stopError) {
      return {
        status: outcome.stopError.quota ? 429 : 502,
        body: {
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
        },
      };
    }

    const detailParts = [];
    if (outcome.localTranslated > 0) detailParts.push(`Local AI: ${outcome.localTranslated} đoạn`);
    if (outcome.geminiTranslated > 0) detailParts.push(`Gemini Batch: ${outcome.geminiTranslated} đoạn (${outcome.geminiCalls} lượt key)`);
    if (outcome.fallbackUsed) detailParts.push('Local chưa bật -> tự chuyển Gemini');
    const detailSuffix = detailParts.length ? ` [${detailParts.join(' · ')}]` : '';

    return {
      status: 200,
      body: {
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
      },
    };
  } finally {
    if (lockOwned) {
      await refreshChapter(chapter.id).catch(() => undefined);
    }
  }
}

async function retranslateSegment({ segmentId, style, qualityProfile, user }) {
  const segment = await segmentRepository.findSegmentById(segmentId);
  if (!segment) {
    throw createHttpError(404, 'Không tìm thấy đoạn');
  }
  const chapter = await chapterRepository.findChapterForTranslation(segment.chapterId);
  if (!canManageContent(chapter.novel, user)) {
    throw createHttpError(403, 'Bạn không có quyền dịch lại đoạn này');
  }
  const mutationBlock = getChapterMutationBlock(chapter.status);
  if (mutationBlock) {
    throw createHttpError(409, mutationBlock);
  }

  const priorSegment = segment.orderIndex > 0
    ? await segmentRepository.findPriorCompletedSegment(chapter.id, segment.orderIndex)
    : null;

  const result = await withUserQuotaLock(user.sub, async () => {
    if ((await aiUsageRepository.countAiUsageToday(user.sub)) >= AI_DAILY_LIMIT) {
      return {
        ok: false,
        error: Object.assign(new Error(`Đã đạt giới hạn ${AI_DAILY_LIMIT} lượt gọi AI trong ngày`), { quota: true }),
      };
    }
    const reviewFeedback = buildRetranslateFeedback(segment, chapter, qualityProfile);
    return translateSingleSegment(
      segment,
      chapter,
      user.sub,
      style || chapter.translationStyle || 'natural',
      qualityProfile,
      null,
      priorSegment?.translatedText || '',
      reviewFeedback
    );
  });

  await refreshChapter(chapter.id);
  await runQaForChapter(chapter.id);
  const fresh = await segmentRepository.findSegmentById(segment.id);

  if (!result.ok) {
    return {
      status: result.error.quota ? 429 : 502,
      body: {
        code: result.error.quota ? 'AI_QUOTA_EXHAUSTED' : 'AI_TRANSLATION_INTERRUPTED',
        message: 'Dịch lại đoạn thất bại',
        error: result.error.message,
        data: fresh,
      },
    };
  }
  return {
    status: 200,
    body: { message: 'Đã dịch lại đoạn', data: fresh },
  };
}

module.exports = {
  getAvailableStyles,
  getTranslationCapabilities,
  getTranslationUsage,
  listChapterSegments,
  retranslateSegment,
  translateChapter,
};

