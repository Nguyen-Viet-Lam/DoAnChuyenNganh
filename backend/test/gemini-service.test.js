const test = require('node:test');
const assert = require('node:assert/strict');
const {
  STYLE_GUIDES,
  buildRollingContext,
  classifyError,
  extractContextTail,
  filterGlossaryForText,
  generateWithRotation,
  getConfiguredKeys,
  packSegmentsIntoBatches,
  parseBatchTranslations,
  splitIntoSegments,
} = require('../src/services/geminiService');

test('all five translation styles are available', () => {
  assert.deepEqual(Object.keys(STYLE_GUIDES), ['modern', 'natural', 'ancient', 'wuxia', 'xianxia']);
});

test('splitIntoSegments preserves order and respects the character limit', () => {
  const text = 'Câu thứ nhất. Câu thứ hai dài hơn.\n\nĐoạn tiếp theo.';
  const segments = splitIntoSegments(text, 22);
  assert.ok(segments.length > 1);
  assert.ok(segments.every((segment) => segment.length <= 22));
  assert.equal(segments.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' '));
});

test('classifyError distinguishes quota, temporary and permanent errors', () => {
  const quota = classifyError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(quota.quota, true);
  assert.equal(quota.retryable, false);

  const temporary = classifyError({ status: 503, message: 'UNAVAILABLE' });
  assert.equal(temporary.retryable, true);
  assert.equal(temporary.quota, false);

  const permanent = classifyError({ status: 400, message: 'Bad request' });
  assert.equal(permanent.retryable, false);
  assert.equal(permanent.quota, false);
});

test('getConfiguredKeys merges GEMINI_API_KEYS and GEMINI_API_KEY cleanly without duplicates', () => {
  const keys = getConfiguredKeys({
    GEMINI_API_KEYS: ' key-1 , key-2, , key-1 ',
    GEMINI_API_KEY: 'key-3',
  });
  assert.deepEqual(keys, ['key-1', 'key-2', 'key-3']);
});

test('packSegmentsIntoBatches groups consecutive segments up to maxBatchChars', () => {
  const segments = [
    { id: '1', originalText: 'a'.repeat(1200) },
    { id: '2', originalText: 'b'.repeat(1200) },
    { id: '3', originalText: 'c'.repeat(1800) },
    { id: '4', originalText: 'd'.repeat(1000) },
  ];
  const batches = packSegmentsIntoBatches(segments, 3000);
  assert.equal(batches.length, 2);
  assert.deepEqual(batches[0].map((s) => s.id), ['1', '2']);
  assert.deepEqual(batches[1].map((s) => s.id), ['3', '4']);
});

test('parseBatchTranslations parses markdown-fenced JSON and validates every index', () => {
  const raw = '```json\n{"translations":[{"index":1,"translatedText":"Hai"},{"index":0,"translatedText":"Một"}]}\n```';
  assert.deepEqual(parseBatchTranslations(raw, 2), ['Một', 'Hai']);

  assert.throws(() => parseBatchTranslations('{"translations":[{"index":0,"translatedText":"Một"}]}', 2));
});

test('filterGlossaryForText only sends terms that occur in the source', () => {
  const glossary = [{ originalTerm: '萧炎', vietnameseTerm: 'Tiêu Viêm', category: 'Nhân vật' }];
  assert.equal(filterGlossaryForText(glossary, '萧炎 đứng lặng', 'zh').length, 1);
  assert.equal(filterGlossaryForText(glossary, 'Không có tên riêng', 'zh').length, 0);
});

test('generateWithRotation retries empty response and succeeds on retry', async () => {
  let calls = 0;
  const output = await generateWithRotation(
    () => ({ model: 'gemini-3.5-flash-lite', contents: 'ping' }),
    {
      env: { GEMINI_API_KEY: 'single-key' },
      cooldownMap: new Map(),
      maxRetries: 2,
      sleep: async () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            return { text: calls === 1 ? '   ' : 'Kết quả hợp lệ' };
          },
        },
      }),
    }
  );
  assert.equal(calls, 2);
  assert.equal(output, 'Kết quả hợp lệ');
});

test('generateWithRotation rotates to next key on 429 quota and cools down exhausted key', async () => {
  const cooldownMap = new Map();
  const usedKeys = [];
  const output = await generateWithRotation(
    () => ({ model: 'gemini-3.5-flash-lite', contents: 'ping' }),
    {
      env: { GEMINI_API_KEYS: 'key-alpha,key-beta' },
      cooldownMap,
      maxRetries: 1,
      sleep: async () => {},
      clientFactory: (apiKey) => ({
        models: {
          generateContent: async () => {
            usedKeys.push(apiKey);
            if (usedKeys.length === 1) {
              const err = new Error('RESOURCE_EXHAUSTED');
              err.status = 429;
              throw err;
            }
            return { text: `ok-from-${apiKey}` };
          },
        },
      }),
    }
  );
  assert.equal(usedKeys.length, 2);
  assert.notEqual(usedKeys[0], usedKeys[1]);
  assert.ok((cooldownMap.get(usedKeys[0]) || 0) > Date.now());
  assert.equal(output, `ok-from-${usedKeys[1]}`);
});

test('splitIntoSegments packs consecutive short dialogue lines with double-newline breaks', () => {
  const dialogue = Array.from({ length: 8 }, (_, i) => `"Thoại ${i + 1}."`).join('\n');
  const segments = splitIntoSegments(dialogue, 1500);
  assert.equal(segments.length, 1);
  assert.ok(segments[0].includes('\n\n'));
});

test('packSegmentsIntoBatches uses 8000-char default limit for long chapters', () => {
  const longSegments = Array.from({ length: 10 }, (_, idx) => ({
    id: `seg-${idx}`,
    originalText: 'A'.repeat(2000),
  }));
  const batches = packSegmentsIntoBatches(longSegments);
  assert.equal(batches.length, 3);
  assert.equal(batches[0].length, 4);
  assert.equal(batches[1].length, 4);
  assert.equal(batches[2].length, 2);
});

test('extractContextTail and buildRollingContext preserve trailing context cleanly', () => {
  const longText = 'Một đoạn văn rất dài mở đầu câu chuyện. '.repeat(20) + 'Lâm Uyên siết chặt thanh kiếm.';
  const tail = extractContextTail(longText, 80);
  assert.ok(tail.startsWith('...'));
  assert.ok(tail.length <= 84);
  assert.ok(tail.includes('Lâm Uyên siết chặt thanh kiếm.'));

  const ctx = buildRollingContext({
    novelTitle: 'Huyền Môn Ký',
    novelDescription: 'Truyện tiên hiệp thử nghiệm',
    previousTranslatedTail: longText,
  });
  assert.match(ctx, /Huyền Môn Ký/);
  assert.match(ctx, /KHÔNG DỊCH LẠI/i);
  assert.ok(ctx.includes('Lâm Uyên siết chặt thanh kiếm.'));
});
