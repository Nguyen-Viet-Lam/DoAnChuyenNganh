const test = require('node:test');
const assert = require('node:assert/strict');
const {
  evaluateTranslationQuality,
  partitionByQuality,
} = require('../src/services/qualityGateService');

test('quality gate rewards glossary, entities and plausible structure', () => {
  const result = evaluateTranslationQuality({
    sourceText: '林明在第 3 层使用青云剑。',
    translatedText: 'Lâm Minh sử dụng Thanh Vân Kiếm tại tầng 3.',
    glossaryTerms: [
      { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
      { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
    ],
    sourceLanguage: 'zh',
    targetLanguage: 'vi',
  });

  assert.ok(result.score >= 80);
  assert.equal(result.metrics.terminology.score, 100);
  assert.equal(result.metrics.entities.score, 100);
});

test('quality gate escalates empty and untranslated candidates', () => {
  const segments = [
    { id: 'good', originalText: '林明在第 3 层使用青云剑。' },
    { id: 'bad', originalText: '第二天，他继续出发。' },
  ];
  const gate = partitionByQuality(
    segments,
    ['Lâm Minh sử dụng Thanh Vân Kiếm tại tầng 3.', '第二天，他继续出发。'],
    {
      profile: 'balanced',
      glossaryTerms: [
        { originalTerm: '林明', vietnameseTerm: 'Lâm Minh' },
        { originalTerm: '青云剑', vietnameseTerm: 'Thanh Vân Kiếm' },
      ],
      sourceLanguage: 'zh',
      targetLanguage: 'vi',
    }
  );

  assert.deepEqual(gate.accepted.map((item) => item.segment.id), ['good']);
  assert.deepEqual(gate.needsGemini.map((item) => item.segment.id), ['bad']);
});
