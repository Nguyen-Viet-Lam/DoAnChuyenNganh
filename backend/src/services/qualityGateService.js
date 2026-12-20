const {
  MOJIBAKE_PATTERN,
  countCjkCharacters,
  extractNumericTokens,
} = require('../utils/textNormalization');

const ALGORITHM_VERSION = 'quality-gate-v2';

const DEFAULT_WEIGHTS = Object.freeze({
  terminology: 0.30,
  coverage: 0.25,
  entities: 0.20,
  fluency: 0.15,
  structure: 0.10,
});

const QUALITY_PROFILES = Object.freeze({
  economy: { id: 'economy', threshold: 65, label: 'Tiết kiệm' },
  balanced: { id: 'balanced', threshold: 80, label: 'Cân bằng' },
  quality: { id: 'quality', threshold: 90, label: 'Chất lượng' },
});

const HYBRID_DECISIONS = Object.freeze({
  LOCAL_ACCEPTED: 'LOCAL_ACCEPTED',
  GEMINI_ESCALATED: 'GEMINI_ESCALATED',
  GEMINI_SELECTED: 'GEMINI_SELECTED',
  LOCAL_RETAINED: 'LOCAL_RETAINED',
  HUMAN_REVIEW_REQUIRED: 'HUMAN_REVIEW_REQUIRED',
});

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function normalizeText(value) {
  return String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function countMatches(text, regex) {
  return [...text.matchAll(regex)].length;
}

function resolveWeights(weights) {
  if (!weights || typeof weights !== 'object' || Array.isArray(weights)) {
    return { ...DEFAULT_WEIGHTS };
  }
  const keys = Object.keys(DEFAULT_WEIGHTS);
  const resolved = {};
  let sum = 0;
  for (const key of keys) {
    const val = Number(weights[key]);
    if (!Number.isFinite(val) || val < 0) return { ...DEFAULT_WEIGHTS };
    resolved[key] = val;
    sum += val;
  }
  if (Math.abs(sum - 1) > 1e-6) {
    return { ...DEFAULT_WEIGHTS };
  }
  return resolved;
}

function getQualityProfile(profile = 'balanced') {
  return QUALITY_PROFILES[profile] || QUALITY_PROFILES.balanced;
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getRelevantTerms(glossaryTerms, sourceText, sourceLanguage = 'zh') {
  const source = normalizeText(sourceText);
  const lowerSource = source.toLocaleLowerCase();
  return (glossaryTerms || []).filter((term) => {
    const original = normalizeText(
      sourceLanguage === 'en' ? term.originalTerm : (term.originalTerm || term.sourceTerm)
    );
    if (!original) return false;
    if (sourceLanguage === 'en') {
      return new RegExp(`(^|\\W)${escapeRegex(original)}(?=\\W|$)`, 'iu').test(source);
    }
    return lowerSource.includes(original.toLocaleLowerCase());
  });
}

function scoreTerminology(sourceText, translatedText, glossaryTerms, sourceLanguage) {
  const relevant = getRelevantTerms(glossaryTerms, sourceText, sourceLanguage);
  if (relevant.length === 0) return { score: 100, matched: 0, total: 0, missingTerms: [] };
  const output = normalizeText(translatedText).toLocaleLowerCase();
  const missingTerms = [];
  let matched = 0;
  for (const term of relevant) {
    const expected = normalizeText(term.vietnameseTerm).toLocaleLowerCase();
    if (expected && output.includes(expected)) {
      matched += 1;
    } else {
      missingTerms.push({
        originalTerm: term.originalTerm || term.sourceTerm,
        vietnameseTerm: term.vietnameseTerm,
      });
    }
  }
  return { score: clamp((matched / relevant.length) * 100), matched, total: relevant.length, missingTerms };
}

function extractNumbers(text) {
  return extractNumericTokens(normalizeText(text), { includePercent: true });
}

const ENGLISH_PRONOUN_CAPITALS = new Set(['I', "I'm", "I've", "I'd", "I'll", 'I’m', 'I’ve', 'I’d', 'I’ll']);

function extractEntities(text, sourceLanguage = 'zh') {
  const normalized = normalizeText(text);
  const numbers = extractNumbers(normalized);
  if (sourceLanguage !== 'en') {
    const latinNames = normalized.match(/\b[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,}(?:\s+[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,})*/gu) || [];
    return [...new Set([...numbers, ...latinNames])];
  }

  // Với tiếng Anh: bỏ từ đơn viết hoa đứng đầu câu (It, Ten, Eleven, The, What...),
  // chỉ giữ cụm tên riêng nhiều từ hoặc từ viết hoa đứng giữa câu.
  const properNames = [];
  const pattern = /\b[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,}(?:\s+[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,})*/gu;
  for (const match of normalized.matchAll(pattern)) {
    const phrase = match[0].trim();
    if (!phrase || ENGLISH_PRONOUN_CAPITALS.has(phrase)) continue;
    const startIndex = match.index ?? 0;
    const prefix = normalized.slice(0, startIndex);
    const isSentenceStart = startIndex === 0 || /(?:^|[.!?…;:\n]["”’')\]\s]*|[“"']\s*)$/.test(prefix);
    const isMultiWord = phrase.includes(' ');
    if (!isSentenceStart || isMultiWord) {
      properNames.push(phrase);
    }
  }
  return [...new Set([...numbers, ...properNames])];
}

function scoreEntities(sourceText, translatedText, sourceLanguage = 'zh') {
  const entities = extractEntities(sourceText, sourceLanguage);
  const sourceNumbers = extractNumbers(sourceText);
  const output = normalizeText(translatedText);
  const lowerOutput = output.toLocaleLowerCase();
  const missingNumbers = sourceNumbers.filter((num) => !output.includes(num));
  if (entities.length === 0) return { score: 100, matched: 0, total: 0, missingNumbers };
  const matched = entities.filter((entity) => lowerOutput.includes(entity.toLocaleLowerCase())).length;
  return { score: clamp((matched / entities.length) * 100), matched, total: entities.length, missingNumbers };
}

function expectedLengthRatio(sourceLanguage) {
  return sourceLanguage === 'zh' ? { idealMin: 1.15, idealMax: 3.8, hardMin: 0.45, hardMax: 5.5 }
    : { idealMin: 0.72, idealMax: 1.75, hardMin: 0.35, hardMax: 2.8 };
}

function scoreCoverage(sourceText, translatedText, sourceLanguage) {
  const sourceLength = Math.max(normalizeText(sourceText).length, 1);
  const outputLength = normalizeText(translatedText).length;
  const ratio = outputLength / sourceLength;
  const range = expectedLengthRatio(sourceLanguage);
  let score = 100;
  if (ratio < range.hardMin || ratio > range.hardMax) score = 20;
  else if (ratio < range.idealMin) score = 45 + 55 * ((ratio - range.hardMin) / (range.idealMin - range.hardMin));
  else if (ratio > range.idealMax) score = 45 + 55 * ((range.hardMax - ratio) / (range.hardMax - range.idealMax));
  return { score: clamp(score), ratio: Number(ratio.toFixed(2)) };
}

function scoreFluency(translatedText, targetLanguage = 'vi') {
  const output = normalizeText(translatedText);
  if (!output) return { score: 0, sourceScriptRatio: 1, repeatedPhrases: 0 };
  const cjk = countCjkCharacters(output);
  const letters = Math.max(countMatches(output, /\p{L}/gu), 1);
  const sourceScriptRatio = targetLanguage === 'vi' ? cjk / letters : 0;
  const words = output.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  let repeatedPhrases = 0;
  for (let index = 2; index < words.length; index += 1) {
    if (words[index] === words[index - 1] && words[index] === words[index - 2]) repeatedPhrases += 1;
  }
  const punctuationPenalty = /([!?.,])\1{2,}/.test(output) ? 10 : 0;
  const score = 100 - Math.min(sourceScriptRatio * 250, 70) - repeatedPhrases * 12 - punctuationPenalty;
  return {
    score: clamp(score),
    sourceScriptRatio: Number(sourceScriptRatio.toFixed(3)),
    repeatedPhrases,
  };
}

function scoreStructure(sourceText, translatedText) {
  const sourceParagraphs = String(sourceText || '').split(/\n+/).filter((item) => item.trim()).length || 1;
  const outputParagraphs = String(translatedText || '').split(/\n+/).filter((item) => item.trim()).length || 1;
  const paragraphDelta = Math.abs(sourceParagraphs - outputParagraphs);
  const quoteCount = (value) => countMatches(String(value || ''), /["“”「」『』]/gu);
  const quoteDelta = Math.abs(quoteCount(sourceText) - quoteCount(translatedText));
  return {
    score: clamp(100 - paragraphDelta * 15 - quoteDelta * 5),
    paragraphDelta,
    quoteDelta,
  };
}

function evaluateTranslationQuality({
  sourceText,
  translatedText,
  glossaryTerms = [],
  sourceLanguage = 'zh',
  targetLanguage = 'vi',
  weights,
  profile = 'balanced',
}) {
  const activeProfile = getQualityProfile(profile);
  const resolvedWeights = resolveWeights(weights);
  const terminology = scoreTerminology(sourceText, translatedText, glossaryTerms, sourceLanguage);
  const coverage = scoreCoverage(sourceText, translatedText, sourceLanguage);
  const entities = scoreEntities(sourceText, translatedText, sourceLanguage);
  const fluency = scoreFluency(translatedText, targetLanguage);
  const structure = scoreStructure(sourceText, translatedText);
  const metrics = { terminology, coverage, entities, fluency, structure };

  let score = Object.entries(resolvedWeights).reduce((total, [name, weight]) => (
    total + (metrics[name]?.score || 0) * weight
  ), 0);

  let hardRejected = false;
  let needsReview = false;
  const reasons = [];
  const rawOutput = String(translatedText ?? '');

  if (!normalizeText(rawOutput)) {
    score = 0;
    hardRejected = true;
    needsReview = true;
    reasons.push('EMPTY_TRANSLATION');
  } else {
    if (MOJIBAKE_PATTERN.test(rawOutput)) {
      score = Math.min(score, 50);
      hardRejected = true;
      needsReview = true;
      reasons.push('MOJIBAKE');
    }
    if (targetLanguage === 'vi' && fluency.sourceScriptRatio >= 0.25) {
      score = Math.min(score, 55);
      hardRejected = true;
      needsReview = true;
      reasons.push('CJK_LEAK');
    }
    if (coverage.score <= 20) {
      score = Math.min(score, 60);
      hardRejected = true;
      needsReview = true;
      reasons.push('COVERAGE_OUT_OF_RANGE');
    }
    if (terminology.total > 0 && terminology.matched === 0) {
      score = Math.min(score, 60);
      needsReview = true;
      reasons.push('ALL_GLOSSARY_MISSED');
    }
    if (entities.missingNumbers.length > 0) {
      needsReview = true;
      reasons.push('NUMBER_MISMATCH');
    }
  }

  const finalScore = Math.round(clamp(score));
  const passed = !hardRejected && finalScore >= activeProfile.threshold;
  if (!passed) needsReview = true;

  return {
    algorithmVersion: ALGORITHM_VERSION,
    profile: activeProfile.id,
    threshold: activeProfile.threshold,
    score: finalScore,
    passed,
    hardRejected,
    needsReview,
    reasons,
    weights: resolvedWeights,
    metrics,
  };
}

function evaluateTranslatedBatch(segments, translatedTexts, chapterOrOptions = {}, qualityProfile = 'balanced') {
  const glossaryTerms = chapterOrOptions?.novel?.glossaryTerms || chapterOrOptions?.glossaryTerms || [];
  const sourceLanguage = chapterOrOptions?.novel?.sourceLanguage || chapterOrOptions?.sourceLanguage || 'zh';
  const targetLanguage = chapterOrOptions?.novel?.targetLanguage || chapterOrOptions?.targetLanguage || 'vi';

  const evaluations = segments.map((segment, index) => evaluateTranslationQuality({
    sourceText: segment.originalText,
    translatedText: translatedTexts[index] ?? '',
    glossaryTerms,
    sourceLanguage,
    targetLanguage,
    profile: qualityProfile,
  }));

  return {
    evaluations,
    needsReviewByIndex: evaluations.map((item) => item.needsReview),
  };
}

function resolveHybridComparison(localCandidate, localEval, geminiCandidate, geminiEval) {
  const geminiClean = !geminiEval.hardRejected;
  const localClean = !localEval.hardRejected;

  if (geminiEval.passed && geminiClean) {
    return {
      chosenText: geminiCandidate,
      source: 'GEMINI',
      evaluation: { ...geminiEval, decision: HYBRID_DECISIONS.GEMINI_SELECTED },
      needsReview: geminiEval.needsReview,
    };
  }

  let pickLocal = false;
  if (localClean && !geminiClean) {
    pickLocal = true;
  } else if (localClean && geminiClean && localEval.score > geminiEval.score) {
    pickLocal = true;
  } else if (!localClean && !geminiClean && localEval.score > geminiEval.score) {
    pickLocal = true;
  }

  if (pickLocal) {
    return {
      chosenText: localCandidate,
      source: 'LOCAL',
      evaluation: { ...localEval, needsReview: true, decision: HYBRID_DECISIONS.LOCAL_RETAINED },
      needsReview: true,
    };
  }

  return {
    chosenText: geminiCandidate,
    source: 'GEMINI',
    evaluation: { ...geminiEval, needsReview: true, decision: HYBRID_DECISIONS.HUMAN_REVIEW_REQUIRED },
    needsReview: true,
  };
}

function partitionByQuality(segments, translations, options = {}) {
  const profile = getQualityProfile(options.profile);
  const accepted = [];
  const needsGemini = [];
  const evaluations = new Map();

  segments.forEach((segment, index) => {
    const translatedText = translations[index] || '';
    const evaluation = evaluateTranslationQuality({
      sourceText: segment.originalText,
      translatedText,
      glossaryTerms: options.glossaryTerms,
      sourceLanguage: options.sourceLanguage,
      targetLanguage: options.targetLanguage,
      weights: options.weights,
      profile: profile.id,
    });
    if (evaluation.passed && !evaluation.hardRejected) {
      const tagged = { ...evaluation, decision: HYBRID_DECISIONS.LOCAL_ACCEPTED };
      evaluations.set(segment.id, tagged);
      accepted.push({ segment, translatedText, evaluation: tagged });
    } else {
      const tagged = { ...evaluation, decision: HYBRID_DECISIONS.GEMINI_ESCALATED };
      evaluations.set(segment.id, tagged);
      needsGemini.push({ segment, localCandidate: translatedText, localEvaluation: tagged, evaluation: tagged });
    }
  });

  return { accepted, needsGemini, evaluations, profile };
}

module.exports = {
  ALGORITHM_VERSION,
  DEFAULT_WEIGHTS,
  HYBRID_DECISIONS,
  QUALITY_PROFILES,
  evaluateTranslatedBatch,
  evaluateTranslationQuality,
  getQualityProfile,
  partitionByQuality,
  resolveHybridComparison,
  resolveWeights,
};
