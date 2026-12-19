const test = require('node:test');
const assert = require('node:assert/strict');

const enabled = process.env.RUN_INTEGRATION_TESTS === '1';
if (enabled) process.env.NODE_ENV = 'test';

test('critical workflow: create, review, publish, read and save progress', { skip: !enabled }, async () => {
  const request = require('supertest');
  const app = require('../../src/index');
  const prisma = require('../../src/prismaClient');
  const { setTestEmailSink } = require('../../src/services/emailService');
  const runId = `${Date.now()}-${process.pid}`;
  const ownerEmail = `integration-owner-${runId}@example.test`;
  const outsiderEmail = `integration-outsider-${runId}@example.test`;
  const password = 'Integration123!';
  const createdUserIds = [];
  const sentEmails = new Map();

  setTestEmailSink(async (mail) => {
    sentEmails.set(mail.to, mail.code);
  });

  async function registerAndLogin(email, displayName) {
    const registration = await request(app)
      .post('/api/auth/register')
      .send({ email, password, displayName });
    assert.equal(registration.status, 201, registration.text);
    assert.equal(registration.body.emailVerified, false);
    createdUserIds.push(registration.body.id);

    const unverifiedLogin = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(unverifiedLogin.status, 403, unverifiedLogin.text);
    assert.equal(unverifiedLogin.body.code, 'EMAIL_NOT_VERIFIED');

    const otp = sentEmails.get(email);
    assert.match(otp || '', /^\d{6}$/);

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ email, otp });
    assert.equal(verifyRes.status, 200, verifyRes.text);
    assert.ok(verifyRes.body.token);

    const login = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(login.status, 200, login.text);
    assert.ok(login.body.token);
    const setCookies = login.headers['set-cookie'] || [];
    const authCookieHeader = setCookies.find((item) => item.startsWith('nv_token='));
    const csrfCookieHeader = setCookies.find((item) => item.startsWith('nv_csrf='));
    assert.ok(authCookieHeader && /HttpOnly/i.test(authCookieHeader), 'Expected HttpOnly nv_token cookie');
    assert.ok(csrfCookieHeader, 'Expected nv_csrf cookie');
    return login.body.token;
  }

  try {
    let ownerToken = await registerAndLogin(ownerEmail, 'Integration Owner');
    const outsiderToken = await registerAndLogin(outsiderEmail, 'Integration Outsider');

    // Verify HttpOnly cookie + double-submit CSRF flow via cookie-only agent
    const cookieAgent = request.agent(app);
    const agentLogin = await cookieAgent.post('/api/auth/login').send({ email: ownerEmail, password });
    assert.equal(agentLogin.status, 200, agentLogin.text);
    const csrfPair = (agentLogin.headers['set-cookie'] || []).find((c) => c.startsWith('nv_csrf=')) || '';
    const csrfValue = csrfPair.split(';')[0].split('=')[1];
    assert.ok(csrfValue);

    const cookieMe = await cookieAgent.get('/api/auth/me');
    assert.equal(cookieMe.status, 200, cookieMe.text);

    const missingCsrf = await cookieAgent.put('/api/auth/profile').send({ displayName: 'CSRF Blocked' });
    assert.equal(missingCsrf.status, 403, missingCsrf.text);
    assert.equal(missingCsrf.body.code, 'CSRF_INVALID');

    const withCsrf = await cookieAgent
      .put('/api/auth/profile')
      .set('X-CSRF-Token', csrfValue)
      .send({ displayName: 'Integration Owner Cookie' });
    assert.equal(withCsrf.status, 200, withCsrf.text);

    const agentLogout = await cookieAgent.post('/api/auth/logout').set('X-CSRF-Token', csrfValue);
    assert.equal(agentLogout.status, 200, agentLogout.text);
    const cookieAfterLogoutMe = await cookieAgent.get('/api/auth/me');
    assert.equal(cookieAfterLogoutMe.status, 401, cookieAfterLogoutMe.text);

    // Re-authenticate Bearer token since logout incremented tokenVersion
    const freshOwnerLogin = await request(app).post('/api/auth/login').send({ email: ownerEmail, password });
    assert.equal(freshOwnerLogin.status, 200, freshOwnerLogin.text);
    ownerToken = freshOwnerLogin.body.token;

    const badCoverResponse = await request(app)
      .post('/api/novels')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: `Bad Cover ${runId}`,
        coverUrl: 'javascript:alert(1)',
      });
    assert.equal(badCoverResponse.status, 400, badCoverResponse.text);

    const novelResponse = await request(app)
      .post('/api/novels')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: `Integration Novel ${runId}`,
        author: 'Test Suite',
        sourceLanguage: 'zh',
        targetLanguage: 'vi',
        visibility: 'PRIVATE',
      });
    assert.equal(novelResponse.status, 201, novelResponse.text);
    const novelId = novelResponse.body.data.id;

    const listNovelsRes = await request(app)
      .get('/api/novels')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(listNovelsRes.status, 200, listNovelsRes.text);
    const listedNovel = listNovelsRes.body.data.find((item) => item.id === novelId);
    assert.ok(listedNovel);
    assert.equal(typeof listedNovel.totalGlossaryTerms, 'number');
    assert.equal(typeof listedNovel.progressPercent, 'number');

    const forbidden = await request(app)
      .get(`/api/novels/${novelId}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(forbidden.status, 403, forbidden.text);

    const directPublishCreate = await request(app)
      .post(`/api/novels/${novelId}/chapters`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        chapterNumber: 1,
        title: 'Bypass Test',
        originalContent: 'Nội dung thử nghiệm.',
        status: 'PUBLISHED',
      });
    assert.equal(directPublishCreate.status, 400, directPublishCreate.text);

    const chapterResponse = await request(app)
      .post(`/api/novels/${novelId}/chapters`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        chapterNumber: 1,
        title: 'Chương kiểm thử',
        originalContent: '夜色笼罩着废弃车站，远处传来缓慢的脚步声。',
      });
    assert.equal(chapterResponse.status, 201, chapterResponse.text);
    const chapterId = chapterResponse.body.data.id;

    const bypassPublication = await request(app)
      .put(`/api/chapters/${chapterId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'PUBLISHED' });
    assert.equal(bypassPublication.status, 400, bypassPublication.text);

    const createdSegment = await prisma.chapterSegment.create({
      data: {
        chapterId,
        orderIndex: 0,
        originalText: '夜色笼罩着废弃车站，远处传来缓慢的脚步声。',
        translatedText: 'Màn đêm phủ xuống nhà ga bỏ hoang, từ phía xa vọng lại tiếng bước chân chậm rãi.',
        status: 'COMPLETED',
        translationSource: 'INTEGRATION_FIXTURE',
      },
    });

    const qaResponse = await request(app)
      .post(`/api/editor/chapters/${chapterId}/qa/run`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(qaResponse.status, 200, qaResponse.text);
    assert.equal(qaResponse.body.summary.errors, 0);

    const reviewResponse = await request(app)
      .post(`/api/editor/chapters/${chapterId}/complete-review`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ force: true });
    assert.equal(reviewResponse.status, 200, reviewResponse.text);
    assert.equal(reviewResponse.body.data.status, 'REVIEWED');

    const publicationResponse = await request(app)
      .patch(`/api/chapters/${chapterId}/publication`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'publish' });
    assert.equal(publicationResponse.status, 200, publicationResponse.text);
    assert.equal(publicationResponse.body.data.status, 'PUBLISHED');

    const publicChapter = await request(app).get(`/api/public/chapters/${chapterId}`);
    assert.equal(publicChapter.status, 200, publicChapter.text);
    assert.ok(publicChapter.headers['x-request-id']);
    assert.equal(publicChapter.headers['x-content-type-options'], 'nosniff');
    assert.match(publicChapter.body.data.content, /Màn đêm/);
    assert.equal(Object.hasOwn(publicChapter.body.data, 'originalContent'), false);

    const publishedEdit = await request(app)
      .put(`/api/editor/segments/${createdSegment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ translatedText: 'Nội dung không được phép ghi đè khi chương đang xuất bản.' });
    assert.equal(publishedEdit.status, 409, publishedEdit.text);

    const unchangedPublicChapter = await request(app).get(`/api/public/chapters/${chapterId}`);
    assert.equal(unchangedPublicChapter.status, 200, unchangedPublicChapter.text);
    assert.match(unchangedPublicChapter.body.data.content, /Màn đêm/);

    const progressResponse = await request(app)
      .put(`/api/reading-progress/${novelId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ chapterId, progressPercent: 42.5 });
    assert.equal(progressResponse.status, 200, progressResponse.text);
    assert.equal(progressResponse.body.data.progressPercent, 42.5);

    const savedProgress = await request(app)
      .get(`/api/reading-progress/${novelId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(savedProgress.status, 200, savedProgress.text);
    assert.equal(savedProgress.body.data.chapter.id, chapterId);

    const passwordChange = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ oldPassword: password, newPassword: 'NewIntegration123!' });
    assert.equal(passwordChange.status, 200, passwordChange.text);
    assert.ok(passwordChange.body.token);

    const staleTokenCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(staleTokenCheck.status, 401, staleTokenCheck.text);

    const freshTokenCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${passwordChange.body.token}`);
    assert.equal(freshTokenCheck.status, 200, freshTokenCheck.text);

    // 1. Logout invalidates active token immediately
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${passwordChange.body.token}`);
    assert.equal(logoutRes.status, 200, logoutRes.text);

    const afterLogoutMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${passwordChange.body.token}`);
    assert.equal(afterLogoutMe.status, 401, afterLogoutMe.text);

    // 2. Forgot password & reset password via OTP (allowing reuse of old password) revokes prior sessions
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: outsiderEmail });
    assert.equal(forgotRes.status, 200, forgotRes.text);
    const resetOtp = sentEmails.get(outsiderEmail);
    assert.match(resetOtp || '', /^\d{6}$/);

    const wrongOtpReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: outsiderEmail, otp: '000000', newPassword: password });
    if (resetOtp !== '000000') {
      assert.equal(wrongOtpReset.status, 400, wrongOtpReset.text);
    }

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: outsiderEmail, otp: resetOtp, newPassword: password });
    assert.equal(resetRes.status, 200, resetRes.text);

    const staleOutsider = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(staleOutsider.status, 401, staleOutsider.text);

    const outsiderRelogin = await request(app)
      .post('/api/auth/login')
      .send({ email: outsiderEmail, password });
    assert.equal(outsiderRelogin.status, 200, outsiderRelogin.text);
  } finally {
    setTestEmailSink(null);
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }
});

test('collaboration, optimistic lock, glossary, async translation lock and admin lock over HTTP', { skip: !enabled }, async () => {
  const request = require('supertest');
  const bcrypt = require('bcrypt');
  const jwt = require('jsonwebtoken');
  const app = require('../../src/index');
  const prisma = require('../../src/prismaClient');
  const runId = `${Date.now()}-${process.pid}-ext`;
  const password = 'Integration123!';
  const createdUserIds = [];

  async function createUser(email, displayName, role = 'USER') {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, passwordHash, displayName, role },
    });
    createdUserIds.push(user.id);
    const token = jwt.sign(
      { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    return { user, token };
  }

  try {
    const owner = await createUser(`ext-owner-${runId}@example.test`, 'Ext Owner');
    const collab = await createUser(`ext-collab-${runId}@example.test`, 'Ext Collaborator');
    const admin = await createUser(`ext-admin-${runId}@example.test`, 'Ext Admin', 'ADMIN');

    const novelRes = await request(app)
      .post('/api/novels')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: `Ext Novel ${runId}`, visibility: 'PUBLIC', sourceLanguage: 'zh', targetLanguage: 'vi' });
    assert.equal(novelRes.status, 201, novelRes.text);
    const novelId = novelRes.body.data.id;

    // Draft chapter created; outsider should see 0 published chapters on /api/projects
    const draftChapRes = await request(app)
      .post(`/api/novels/${novelId}/chapters`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ chapterNumber: 1, title: 'Chương 1', originalContent: '萧炎看着远方。' });
    assert.equal(draftChapRes.status, 201, draftChapRes.text);
    const chapterId = draftChapRes.body.data.id;

    const adminHeaders = { Authorization: `Bearer ${admin.token}` };
    for (const [path, body] of [
      ['/api/novels', { title: 'Admin must not create' }],
      [`/api/novels/${novelId}/chapters`, { title: 'Admin draft', originalContent: 'text' }],
      [`/api/chapters/${chapterId}/translate`, {}],
      ['/api/segments/not-a-segment/retranslate', {}],
      ['/api/ai/quick-translate', { text: 'hello' }],
      [`/api/editor/chapters/${chapterId}/complete-review`, {}],
    ]) {
      const denied = await request(app).post(path).set(adminHeaders).send(body);
      assert.equal(denied.status, 403, `Admin contributor action must be denied: ${path}`);
    }
    const authors = await request(app).get('/api/admin/users?kind=authors').set(adminHeaders);
    assert.equal(authors.status, 200);
    assert.ok(authors.body.data.some((u) => u.id === owner.user.id));
    assert.ok(authors.body.data.every((u) => u.role === 'USER' && u.totalNovels > 0));
    const ownerWorks = await request(app).get(`/api/novels?uploaderId=${owner.user.id}`).set(adminHeaders);
    assert.equal(ownerWorks.status, 200);
    assert.ok(ownerWorks.body.data.every((n) => n.uploaderId === owner.user.id));
    const adminEdit = await request(app).put(`/api/novels/${novelId}`).set(adminHeaders).send({ title: `Moderated ${runId}` });
    assert.equal(adminEdit.status, 200);

    const seg = await prisma.chapterSegment.create({
      data: {
        chapterId,
        orderIndex: 0,
        originalText: '萧炎看着远方。',
        translatedText: 'Bản dịch ban đầu',
        status: 'COMPLETED',
      },
    });

    const publicProjList = await request(app)
      .get('/api/projects?scope=public')
      .set('Authorization', `Bearer ${collab.token}`);
    assert.equal(publicProjList.status, 200, publicProjList.text);
    const publicProj = publicProjList.body.data.find((p) => p.id === novelId);
    assert.ok(publicProj);
    assert.equal(publicProj.totalChapters, 0);
    assert.equal(publicProj.openQaIssues, 0);

    // Owner adds collaborator as VIEWER
    const addMemberRes = await request(app)
      .post(`/api/projects/${novelId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: collab.user.email, role: 'VIEWER' });
    assert.equal(addMemberRes.status, 201, addMemberRes.text);
    const memberId = addMemberRes.body.data.id;

    // VIEWER can read segments but cannot edit segment or run QA
    const viewerRead = await request(app)
      .get(`/api/chapters/${chapterId}/segments`)
      .set('Authorization', `Bearer ${collab.token}`);
    assert.equal(viewerRead.status, 200, viewerRead.text);

    const viewerEdit = await request(app)
      .put(`/api/editor/segments/${seg.id}`)
      .set('Authorization', `Bearer ${collab.token}`)
      .send({ translatedText: 'Không được phép' });
    assert.equal(viewerEdit.status, 403, viewerEdit.text);

    // Promote to EDITOR, verify optimistic lock conflict detection
    const promoteRes = await request(app)
      .patch(`/api/projects/${novelId}/members/${memberId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ role: 'EDITOR' });
    assert.equal(promoteRes.status, 200, promoteRes.text);

    const firstEdit = await request(app)
      .put(`/api/editor/segments/${seg.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ translatedText: 'Bản sửa từ Owner', expectedUpdatedAt: seg.updatedAt.toISOString() });
    assert.equal(firstEdit.status, 200, firstEdit.text);

    const staleEdit = await request(app)
      .put(`/api/editor/segments/${seg.id}`)
      .set('Authorization', `Bearer ${collab.token}`)
      .send({ translatedText: 'Ghi đè vô tình', expectedUpdatedAt: seg.updatedAt.toISOString() });
    assert.equal(staleEdit.status, 409, staleEdit.text);
    assert.equal(staleEdit.body.code, 'SEGMENT_CONFLICT');
    assert.equal(staleEdit.body.data.translatedText, 'Bản sửa từ Owner');

    // Glossary batch + duplicate detection
    const batchGlossary = await request(app)
      .post(`/api/novels/${novelId}/glossary/batch`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ terms: [{ originalTerm: '萧炎', vietnameseTerm: 'Tiêu Viêm', category: 'CHARACTER' }] });
    assert.equal(batchGlossary.status, 200, batchGlossary.text);

    const dupGlossary = await request(app)
      .post(`/api/novels/${novelId}/glossary`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ originalTerm: '萧炎', vietnameseTerm: 'Tiêu Viêm' });
    assert.equal(dupGlossary.status, 409, dupGlossary.text);

    // Async translation lock (202 Accepted) + simultaneous 409 lock rejection
    const asyncChapRes = await request(app)
      .post(`/api/novels/${novelId}/chapters`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ chapterNumber: 2, title: 'Chương 2 Async', originalContent: '林动微微一笑。' });
    assert.equal(asyncChapRes.status, 201, asyncChapRes.text);
    const asyncChapId = asyncChapRes.body.data.id;

    const startAsync = await request(app)
      .post(`/api/chapters/${asyncChapId}/translate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ style: 'xianxia', mode: 'gemini', async: true });
    assert.equal(startAsync.status, 202, startAsync.text);
    assert.equal(startAsync.body.async, true);

    const concurrentTranslate = await request(app)
      .post(`/api/chapters/${asyncChapId}/translate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ style: 'xianxia', mode: 'gemini', async: true });
    assert.equal(concurrentTranslate.status, 409, concurrentTranslate.text);

    // Wait briefly until background translation completes or settles cleanly off TRANSLATING
    for (let i = 0; i < 40; i += 1) {
      const pollRes = await request(app)
        .get(`/api/chapters/${asyncChapId}/segments`)
        .set('Authorization', `Bearer ${owner.token}`);
      if (pollRes.body.chapterStatus !== 'TRANSLATING') break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    // Remove member and test Admin lock revoking active access immediately
    const removeMemberRes = await request(app)
      .delete(`/api/projects/${novelId}/members/${memberId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(removeMemberRes.status, 200, removeMemberRes.text);

    const lockRes = await request(app)
      .patch(`/api/admin/users/${collab.user.id}/lock`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isLocked: true });
    assert.equal(lockRes.status, 200, lockRes.text);

    const lockedCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${collab.token}`);
    assert.equal(lockedCheck.status, 403, lockedCheck.text);
    assert.equal(lockedCheck.body.code, 'ACCOUNT_LOCKED');
  } finally {
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }
});
