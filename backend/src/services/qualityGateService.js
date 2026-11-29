const DEFAULT_WEIGHTS = Object.freeze({
  terminology: 0.30,
  coverage: 0.25,
  entities: 0.20,
  fluency: 0.15,
  structure: 0.10,
});

const QUALITY_PROFILES = Object.freeze({
  economy: { threshold: 65, label: 'Tiết kiệm' },
  balanced: { threshold: 80, label: 'Cân bằng' },
  quality: { threshold: 90, label: 'Chất lượng' },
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

function getRelevantTerms(glossaryTerms, sourceText, sourceLanguage = 'zh') {
  const source = normalizeText(sourceText).toLocaleLowerCase();
  return (glossaryTerms || []).filter((term) => {
    const original = normalizeText(
      sourceLanguage === 'en' ? term.originalTerm : (term.originalTerm || term.sourceTerm)
    ).toLocaleLowerCase();
    return original && source.includes(original);
  });
}

function scoreTerminology(sourceText, translatedText, glossaryTerms, sourceLanguage) {
  const relevant = getRelevantTerms(glossaryTerms, sourceText, sourceLanguage);
  if (relevant.length === 0) return { score: 100, matched: 0, total: 0 };
  const output = normalizeText(translatedText).toLocaleLowerCase();
  const matched = relevant.filter((term) => {
    const expected = normalizeText(term.vietnameseTerm).toLocaleLowerCase();
    return expected && output.includes(expected);
  }).length;
  return { score: clamp((matched / relevant.length) * 100), matched, total: relevant.length };
}

function extractEntities(text) {
  const normalized = normalizeText(text);
  const numbers = normalized.match(/\d+(?:[.,]\d+)?%?/g) || [];
  const latinNames = normalized.match(/\b[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,}(?:\s+[A-ZÀ-Ỹ][\p{L}\p{M}'’-]{1,})*/gu) || [];
  return [...new Set([...numbers, ...latinNames])];
}

function scoreEntities(sourceText, translatedText) {
  const entities = extractEntities(sourceText);
  if (entities.length === 0) return { score: 100, matched: 0, total: 0 };
  const output = normalizeText(translatedText).toLocaleLowerCase();
  const matched = entities.filter((entity) => output.includes(entity.toLocaleLowerCase())).length;
  return { score: clamp((matched / entities.length) * 100), matched, total: entities.length };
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
  const cjk = countMatches(output, /[\u3400-\u9fff]/gu);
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
  weights = DEFAULT_WEIGHTS,
}) {
  const terminology = scoreTerminology(sourceText, translatedText, glossaryTerms, sourceLanguage);
  const coverage = scoreCoverage(sourceText, translatedText, sourceLanguage);
  const entities = scoreEntities(sourceText, translatedText);
  const fluency = scoreFluency(translatedText, targetLanguage);
  const structure = scoreStructure(sourceText, translatedText);
  const metrics = { terminology, coverage, entities, fluency, structure };
  let score = Object.entries(weights).reduce((total, [name, weight]) => (
    total + (metrics[name]?.score || 0) * weight
  ), 0);
  // Hard safety gates prevent a fluent-looking score from accepting empty or untranslated text.
  if (!normalizeText(translatedText)) score = 0;
  else if (targetLanguage === 'vi' && fluency.sourceScriptRatio >= 0.25) score = Math.min(score, 55);
  else if (coverage.score <= 20) score = Math.min(score, 60);
  return {
    score: Math.round(clamp(score)),
    weights,
    metrics,
    algorithmVersion: 'quality-gate-v1',
  };
}

function getQualityProfile(profile = 'balanced') {
  return QUALITY_PROFILES[profile] || QUALITY_PROFILES.balanced;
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
    });
    evaluations.set(segment.id, evaluation);
    const item = { segment, translatedText, evaluation };
    if (evaluation.score >= profile.threshold) accepted.push(item);
    else needsGemini.push(item);
  });
  return { accepted, needsGemini, evaluations, profile };
}

module.exports = {
  DEFAULT_WEIGHTS,
  QUALITY_PROFILES,
  evaluateTranslationQuality,
  getQualityProfile,
  partitionByQuality,
};
