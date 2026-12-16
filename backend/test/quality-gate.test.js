const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ALGORITHM_VERSION,
  DEFAULT_WEIGHTS,
  HYBRID_DECISIONS,
  evaluateTranslatedBatch,
  evaluateTranslationQuality,
  partitionByQuality,
  resolveHybridComparison,
  resolveWeights,
} = require('../src/services/qualityGateService');

test('1. empty translation scores 0 and is hard rejected', () => {
  const result = evaluateTranslationQuality({
    sourceText: '林明站在青云山顶。',
    translatedText: '   ',
  });
  assert.equal(result.algorithmVersion, ALGORITHM_VERSION);
  assert.equal(result.score, 0);
  assert.equal(result.passed, false);
  assert.equal(result.hardRejected, true);
  assert.equal(result.needsReview, true);
  assert.ok(result.reasons.includes('EMPTY_TRANSLATION'));
});

test('2. CJK leak >= 25% caps score at 55 and hard rejects', () => {
  const result = evaluateTranslationQuality({
    sourceText: '林明站在青云山顶，望着远方。',
    translatedText: 'Lâm Minh đứng 林明站在青云山顶望着远方。',
    sourceLanguage: 'zh',
    targetLanguage: 'vi',
  });
  assert.ok(result.score <= 55);
  assert.equal(result.hardRejected, true);
  assert.equal(result.passed, false);
  assert.ok(result.reasons.includes('CJK_LEAK'));
});

test('3. glossary matched gets 100 and all-missed caps score + flags review', () => {
  const glossary = [
    { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
    { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
  ];
  const matched = evaluateTranslationQuality({
    sourceText: '林明在第 3 层使用青云剑。',
    translatedText: 'Lâm Minh sử dụng Thanh Vân Kiếm tại tầng 3.',
    glossaryTerms: glossary,
  });
  assert.equal(matched.metrics.terminology.score, 100);

  const missedAll = evaluateTranslationQuality({
    sourceText: '林明使用青云剑。',
    translatedText: 'Người thanh niên rút thanh trường kiếm trong tay ra.',
    glossaryTerms: glossary,
  });
  assert.equal(missedAll.metrics.terminology.score, 0);
  assert.ok(missedAll.score <= 60);
  assert.equal(missedAll.needsReview, true);
  assert.ok(missedAll.reasons.includes('ALL_GLOSSARY_MISSED'));
});

test('4. coverage outside hard range caps score at 60 and hard rejects', () => {
  const result = evaluateTranslationQuality({
    sourceText: '夜色笼罩着古老的城池，城墙上的灯火在风中摇曳不定。'.repeat(3),
    translatedText: 'Ngắn.',
    sourceLanguage: 'zh',
    targetLanguage: 'vi',
  });
  assert.ok(result.score <= 60);
  assert.equal(result.hardRejected, true);
  assert.equal(result.passed, false);
  assert.ok(result.reasons.includes('COVERAGE_OUT_OF_RANGE'));
});

test('5. missing source numbers flag NUMBER_MISMATCH and needsReview', () => {
  const result = evaluateTranslationQuality({
    sourceText: '第 108 阵法 trong 30 ngày.',
    translatedText: 'Trận pháp ấy duy trì trong ba mươi ngày liên tục.',
    sourceLanguage: 'zh',
    targetLanguage: 'vi',
  });
  assert.equal(result.needsReview, true);
  assert.ok(result.reasons.includes('NUMBER_MISMATCH'));
});

test('6. paragraph and quote deltas reduce structure score', () => {
  const clean = evaluateTranslationQuality({
    sourceText: '“你好。”\n\n他笑了。',
    translatedText: '“Chào bạn.”\n\nAnh ấy mỉm cười nhẹ nhàng.',
  });
  const broken = evaluateTranslationQuality({
    sourceText: '“你好。”\n\n他笑了。',
    translatedText: 'Chào bạn. Anh ấy mỉm cười nhẹ nhàng.',
  });
  assert.ok(clean.metrics.structure.score > broken.metrics.structure.score);
});

test('7. invalid weights safely fall back to default weights without NaN', () => {
  assert.deepEqual(resolveWeights({ terminology: 0.9 }), DEFAULT_WEIGHTS);
  assert.deepEqual(resolveWeights('bad-weights'), DEFAULT_WEIGHTS);
  const result = evaluateTranslationQuality({
    sourceText: '你好世界',
    translatedText: 'Xin chào thế giới tươi đẹp.',
    weights: { terminology: -1, coverage: 2, entities: 0, fluency: 0, structure: 0 },
  });
  assert.equal(Number.isFinite(result.score), true);
  assert.deepEqual(result.weights, DEFAULT_WEIGHTS);
});

test('8. passed respects profile thresholds (economy=65, balanced=80, quality=90)', () => {
  const common = {
    sourceText: '林明在第 3 层使用青云剑。',
    translatedText: 'Lâm Minh rút kiếm ở tầng 3.',
    glossaryTerms: [
      { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
      { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
    ],
  };
  const econ = evaluateTranslationQuality({ ...common, profile: 'economy' });
  const bal = evaluateTranslationQuality({ ...common, profile: 'balanced' });
  const qual = evaluateTranslationQuality({ ...common, profile: 'quality' });
  assert.equal(econ.threshold, 65);
  assert.equal(bal.threshold, 80);
  assert.equal(qual.threshold, 90);
  assert.equal(econ.passed, econ.score >= 65 && !econ.hardRejected);
  assert.equal(bal.passed, bal.score >= 80 && !bal.hardRejected);
  assert.equal(qual.passed, qual.score >= 90 && !qual.hardRejected);
});

test('9. evaluateTranslatedBatch marks below-threshold Gemini outputs for review per segment', () => {
  const segments = [
    { id: 's1', originalText: '林明在第 3 层使用青云剑。' },
    { id: 's2', originalText: '林明站在山顶，望着云海。' },
  ];
  const chapter = {
    novel: {
      sourceLanguage: 'zh',
      targetLanguage: 'vi',
      glossaryTerms: [
        { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
        { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
      ],
    },
  };
  const batch = evaluateTranslatedBatch(
    segments,
    ['Lâm Minh sử dụng Thanh Vân Kiếm tại tầng 3.', 'Ngắn.'],
    chapter,
    'balanced'
  );
  assert.equal(batch.evaluations[0].passed, true);
  assert.equal(batch.needsReviewByIndex[0], false);
  assert.equal(batch.evaluations[1].passed, false);
  assert.equal(batch.needsReviewByIndex[1], true);
});

test('10-11. hybrid routing keeps passing Local without calling Gemini and escalates failing Local', () => {
  const glossary = [
    { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
    { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
  ];
  const segments = [
    { id: 'local-ok', originalText: '林明在第 3 层使用青云剑。' },
    { id: 'local-fail', originalText: '第二天，他继续出发。' },
  ];
  const gate = partitionByQuality(
    segments,
    ['Lâm Minh sử dụng Thanh Vân Kiếm tại tầng 3.', '第二天，他继续出发。'],
    { profile: 'balanced', glossaryTerms: glossary, sourceLanguage: 'zh', targetLanguage: 'vi' }
  );

  assert.deepEqual(gate.accepted.map((item) => item.segment.id), ['local-ok']);
  assert.equal(gate.accepted[0].evaluation.decision, HYBRID_DECISIONS.LOCAL_ACCEPTED);
  assert.deepEqual(gate.needsGemini.map((item) => item.segment.id), ['local-fail']);
  assert.equal(gate.needsGemini[0].evaluation.decision, HYBRID_DECISIONS.GEMINI_ESCALATED);

  const geminiPassEval = evaluateTranslationQuality({
    sourceText: '第二天，他继续出发。',
    translatedText: 'Ngày hôm sau, hắn tiếp tục lên đường.',
    profile: 'balanced',
  });
  const selected = resolveHybridComparison(
    gate.needsGemini[0].localCandidate,
    gate.needsGemini[0].localEvaluation,
    'Ngày hôm sau, hắn tiếp tục lên đường.',
    geminiPassEval
  );
  assert.equal(selected.source, 'GEMINI');
  assert.equal(selected.evaluation.decision, HYBRID_DECISIONS.GEMINI_SELECTED);
});

test('12. when both Local and Gemini fail threshold, selects cleaner higher score and forces human review', () => {
  const localWeakClean = evaluateTranslationQuality({
    sourceText: '林明 sử dụng Thanh Vân Kiếm.',
    translatedText: 'Hắn vung thanh kiếm màu xanh.',
    glossaryTerms: [{ originalTerm: '林明', vietnameseTerm: 'Lâm Minh' }],
    profile: 'quality',
  });
  const geminiHardReject = evaluateTranslationQuality({
    sourceText: '林明 sử dụng Thanh Vân Kiếm.',
    translatedText: '林明使用青云剑。',
    glossaryTerms: [{ originalTerm: '林明', vietnameseTerm: 'Lâm Minh' }],
    profile: 'quality',
  });

  const retained = resolveHybridComparison(
    'Hắn vung thanh kiếm màu xanh.',
    localWeakClean,
    '林明使用青云剑。',
    geminiHardReject
  );
  assert.equal(retained.source, 'LOCAL');
  assert.equal(retained.needsReview, true);
  assert.equal(retained.evaluation.decision, HYBRID_DECISIONS.LOCAL_RETAINED);

  const bothWeakClean = resolveHybridComparison(
    'Ngắn',
    { ...localWeakClean, hardRejected: false, score: 52, passed: false },
    'Dài hơn chút nhưng vẫn thiếu thuật ngữ.',
    { ...localWeakClean, hardRejected: false, score: 58, passed: false }
  );
  assert.equal(bothWeakClean.source, 'GEMINI');
  assert.equal(bothWeakClean.needsReview, true);
  assert.equal(bothWeakClean.evaluation.decision, HYBRID_DECISIONS.HUMAN_REVIEW_REQUIRED);
});
