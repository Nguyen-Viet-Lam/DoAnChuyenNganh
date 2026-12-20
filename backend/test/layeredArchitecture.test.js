const test = require('node:test');
const assert = require('node:assert/strict');

const { ENTITY_TABLES, ROLES, CHAPTER_STATUSES } = require('../src/entities');
const { validateCreateGenreDto } = require('../src/dto/genre.dto');
const { validateQuickTranslationDto, validateDatasetExportQueryDto } = require('../src/dto/ai.dto');
const { validateProjectSettingsDto, validateProjectMemberCreateDto } = require('../src/dto/project.dto');
const {
  parseAdminUserListQueryDto,
  parseModerationLogQueryDto,
  validateAdminLockChangeDto,
  validateNovelSuspensionDto,
} = require('../src/dto/admin.dto');
const { buildAdminNoticeMailContent, sendAdminNoticeEmail } = require('../src/services/emailService');
const { parsePublicNovelsQueryDto } = require('../src/dto/public.dto');
const { parseRegisterDto, toUserResponseDto } = require('../src/dto/auth.dto');
const { parseCreateNovelDto } = require('../src/dto/novel.dto');
const { parseCreateChapterDto } = require('../src/dto/chapter.dto');
const { createHttpError } = require('../src/utils/appError');
const { parseCookies } = require('../src/utils/cookies');
const { extractAuthToken } = require('../src/middleware/auth');
const { tokensMatch, verifyCsrfForCookieSession } = require('../src/middleware/csrf');

test('entities expose 13 database table mappings and core enums', () => {
  assert.equal(Object.keys(ENTITY_TABLES).length, 13);
  assert.equal(ENTITY_TABLES.ModerationLog, 'moderation_logs');
  assert.equal(ROLES.ADMIN, 'ADMIN');
  assert.ok(CHAPTER_STATUSES.has('PUBLISHED'));
});

test('DTO parsers validate bad payloads cleanly', () => {
  assert.ok(validateCreateGenreDto({ name: 'Tiên Hiệp' }).error);
  assert.equal(validateCreateGenreDto({ name: ' Tiên Hiệp ', slug: ' tien-hiep ' }).slug, 'tien-hiep');
  assert.ok(validateDatasetExportQueryDto({ split: 'unknown' }).error);
  assert.equal(validateDatasetExportQueryDto({ split: 'validation' }).split, 'validation');
  assert.ok(validateQuickTranslationDto({ text: '' }).error);
  assert.ok(validateProjectSettingsDto({ visibility: 'INVALID' }).error);
  assert.equal(validateProjectMemberCreateDto({ email: ' User@Example.com ', role: 'editor' }).role, 'EDITOR');
  assert.equal(parseAdminUserListQueryDto({ page: '2', limit: '10' }).skip, 10);
  assert.ok(validateAdminLockChangeDto({ actorId: 'u1', targetId: 'u1', isLocked: true }));
  assert.ok(validateNovelSuspensionDto({ isSuspended: true, reason: 'abc' }));
  assert.equal(validateNovelSuspensionDto({ isSuspended: true, reason: 'Vi phạm bản quyền nội dung' }), null);
  assert.equal(validateNovelSuspensionDto({ isSuspended: false, reason: '' }), null);
  assert.equal(parseModerationLogQueryDto({ targetType: 'NOVEL', action: 'SUSPEND_NOVEL', q: ' kiếm ' }).q, 'kiếm');
  assert.equal(parseModerationLogQueryDto({ targetType: 'INVALID' }).targetType, undefined);
  assert.deepEqual(parsePublicNovelsQueryDto({ q: ' Huyền ', genreId: ' g1 ' }), { q: 'Huyền', genreId: 'g1' });
  assert.ok(parseRegisterDto({ email: 'bad', password: '123', displayName: '' }).error);
  assert.equal(toUserResponseDto({ id: '1', email: 'a@b.c', displayName: 'A', role: 'USER', emailVerified: true }).passwordHash, undefined);
  assert.ok(parseCreateNovelDto({ title: '' }).error);
  assert.ok(parseCreateChapterDto({ title: 'C1', originalContent: 'abc', status: 'PUBLISHED' }).error);
});

test('createHttpError attaches HTTP status and optional metadata', () => {
  const err = createHttpError(409, 'Conflict', { code: 'SEGMENT_CONFLICT' });
  assert.equal(err.status, 409);
  assert.equal(err.code, 'SEGMENT_CONFLICT');
  assert.equal(err.message, 'Conflict');
});

test('cookie parser, token extraction and CSRF double-submit verification behave safely', () => {
  const parsed = parseCookies('nv_token=abc.def.ghi; nv_csrf=1234567890abcdef');
  assert.equal(parsed.nv_token, 'abc.def.ghi');
  assert.equal(parsed.nv_csrf, '1234567890abcdef');

  assert.deepEqual(
    extractAuthToken({ headers: { authorization: 'Bearer hdr-token', cookie: 'nv_token=cookie-token' } }),
    { token: 'hdr-token', source: 'bearer' }
  );
  assert.deepEqual(
    extractAuthToken({ headers: { cookie: 'nv_token=cookie-token' } }),
    { token: 'cookie-token', source: 'cookie' }
  );

  assert.equal(tokensMatch('secret123', 'secret123'), true);
  assert.equal(tokensMatch('secret123', 'secret124'), false);

  let statusCode = 200;
  let body = null;
  const mockRes = {
    status(code) { statusCode = code; return this; },
    json(payload) { body = payload; return this; },
  };
  const blocked = verifyCsrfForCookieSession({
    method: 'POST',
    headers: { cookie: 'nv_token=abc; nv_csrf=goodtoken' },
    get() { return ''; },
  }, mockRes);
  assert.equal(blocked, false);
  assert.equal(statusCode, 403);
  assert.equal(body.code, 'CSRF_INVALID');

  const allowed = verifyCsrfForCookieSession({
    method: 'POST',
    headers: { cookie: 'nv_token=abc; nv_csrf=goodtoken' },
    get(name) { return name.toLowerCase() === 'x-csrf-token' ? 'goodtoken' : ''; },
  }, mockRes);
  assert.equal(allowed, true);
});

test('admin notice email builds escaped HTML and sends via SMTP override or fallback', async () => {
  const mail = buildAdminNoticeMailContent({
    displayName: '<b>Author</b>',
    action: 'SUSPEND_NOVEL',
    targetLabel: 'Kiếm Lai',
    reason: 'Nội dung <script>alert(1)</script> cần rà soát',
  });
  assert.match(mail.subject, /đình chỉ/i);
  assert.match(mail.html, /&lt;b&gt;Author&lt;\/b&gt;/);
  assert.doesNotMatch(mail.html, /<script>/);

  let sentPayload = null;
  const result = await sendAdminNoticeEmail(
    {
      to: 'author@example.com',
      displayName: 'Author',
      action: 'LOCK_USER',
      targetLabel: 'Author (author@example.com)',
      reason: 'Vi phạm điều khoản sử dụng',
    },
    {
      async sendMail(payload) {
        sentPayload = payload;
      },
    }
  );
  assert.equal(result.delivered, true);
  assert.equal(result.deliveryMode, 'smtp');
  assert.equal(sentPayload.to, 'author@example.com');
  assert.match(sentPayload.subject, /tạm khóa/i);
});

test('quality gate ignores English sentence-start capitals and reports missing glossary terms', () => {
  const { evaluateTranslationQuality } = require('../src/services/qualityGateService');
  const cleanResult = evaluateTranslationQuality({
    sourceText: 'Ten o\'clock passed. Eleven arrived quickly. What is it then? Sherlock Holmes smiled at 221B.',
    translatedText: 'Mười giờ trôi qua. Mười một giờ đến rất nhanh. Vậy rốt cuộc là chuyện gì? Sherlock Holmes mỉm cười tại 221B.',
    glossaryTerms: [{ originalTerm: 'Sherlock Holmes', vietnameseTerm: 'Sherlock Holmes' }],
    sourceLanguage: 'en',
    targetLanguage: 'vi',
    profile: 'balanced',
  });
  assert.equal(cleanResult.metrics.entities.score, 100);
  assert.equal(cleanResult.metrics.terminology.missingTerms.length, 0);
  assert.equal(cleanResult.passed, true);

  const missedGlossary = evaluateTranslationQuality({
    sourceText: 'We went down Baker Street in silence.',
    translatedText: 'Chúng tôi đi dọc đường Baker trong im lặng.',
    glossaryTerms: [{ originalTerm: 'Baker Street', vietnameseTerm: 'Phố Baker' }],
    sourceLanguage: 'en',
    targetLanguage: 'vi',
    profile: 'balanced',
  });
  assert.equal(missedGlossary.metrics.terminology.missingTerms.length, 1);
  assert.equal(missedGlossary.metrics.terminology.missingTerms[0].vietnameseTerm, 'Phố Baker');
});

