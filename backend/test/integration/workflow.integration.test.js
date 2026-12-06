const test = require('node:test');
const assert = require('node:assert/strict');

const enabled = process.env.RUN_INTEGRATION_TESTS === '1';
if (enabled) process.env.NODE_ENV = 'test';

test('critical workflow: create, review, publish, read and save progress', { skip: !enabled }, async () => {
  const request = require('supertest');
  const app = require('../../src/index');
  const prisma = require('../../src/prismaClient');
  const runId = `${Date.now()}-${process.pid}`;
  const ownerEmail = `integration-owner-${runId}@example.test`;
  const outsiderEmail = `integration-outsider-${runId}@example.test`;
  const password = 'Integration123!';
  const createdUserIds = [];

  async function registerAndLogin(email, displayName) {
    const registration = await request(app)
      .post('/api/auth/register')
      .send({ email, password, displayName });
    assert.equal(registration.status, 201, registration.text);
    createdUserIds.push(registration.body.id);

    const login = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(login.status, 200, login.text);
    assert.ok(login.body.token);
    return login.body.token;
  }

  try {
    const ownerToken = await registerAndLogin(ownerEmail, 'Integration Owner');
    const outsiderToken = await registerAndLogin(outsiderEmail, 'Integration Outsider');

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

    const forbidden = await request(app)
      .get(`/api/novels/${novelId}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(forbidden.status, 403, forbidden.text);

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

    await prisma.chapterSegment.create({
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
  } finally {
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }
});
