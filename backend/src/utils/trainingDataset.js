const crypto = require('node:crypto');

function normalizeSample(segment) {
  return {
    input_text: segment.originalText.trim(),
    output_text: segment.translatedText.trim(),
    metadata: {
      novelId: segment.chapter.novelId,
      chapterId: segment.chapterId,
      segmentId: segment.id,
      sourceLanguage: segment.chapter.novel.sourceLanguage,
      targetLanguage: segment.chapter.novel.targetLanguage,
      style: segment.chapter.translationStyle || 'natural',
    },
  };
}

function isEligibleSegment(segment) {
  if (!['REVIEWED', 'PUBLISHED'].includes(segment.chapter.status)) return false;
  if (segment.status !== 'COMPLETED' || segment.needsReview) return false;
  if (!segment.originalText?.trim() || !segment.translatedText?.trim()) return false;
  if (segment.originalText.trim().length < 20 || segment.translatedText.trim().length < 20) return false;
  return !segment.qaIssues.some((issue) => issue.severity === 'ERROR' && !issue.ignored);
}

function splitNameForNovel(novelId) {
  const bucket = parseInt(crypto.createHash('sha256').update(novelId).digest('hex').slice(0, 8), 16) % 10;
  if (bucket < 8) return 'train';
  if (bucket === 8) return 'validation';
  return 'test';
}

function buildDataset(segments) {
  const seen = new Set();
  const splits = { train: [], validation: [], test: [] };

  for (const segment of segments) {
    if (!isEligibleSegment(segment)) continue;
    const sample = normalizeSample(segment);
    const fingerprint = `${sample.input_text}\u0000${sample.output_text}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    splits[splitNameForNovel(sample.metadata.novelId)].push(sample);
  }

  const total = splits.train.length + splits.validation.length + splits.test.length;
  return {
    status: total >= 100 ? 'READY' : 'NOT_READY',
    minimumRequired: 100,
    total,
    splits,
  };
}

module.exports = { buildDataset, isEligibleSegment, splitNameForNovel };
