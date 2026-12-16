const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-unit-tests';

const {
  buildOtpMailContent,
  generateOtpCode,
  hashOtpCode,
  sendOtpEmail,
  setTestEmailSink,
  verifyOtpHash,
} = require('../src/services/emailService');
const { validateOtpCode } = require('../src/utils/validation');

test('generateOtpCode returns 6 numeric digits', () => {
  for (let i = 0; i < 20; i += 1) {
    const code = generateOtpCode();
    assert.match(code, /^\d{6}$/);
  }
});

test('hashOtpCode and verifyOtpHash bind OTP to userId and purpose', () => {
  const hash = hashOtpCode({ userId: 'user-1', purpose: 'VERIFY_EMAIL', code: '482910' });
  assert.equal(verifyOtpHash({ userId: 'user-1', purpose: 'VERIFY_EMAIL', code: '482910', expectedHash: hash }), true);
  assert.equal(verifyOtpHash({ userId: 'user-1', purpose: 'VERIFY_EMAIL', code: '482911', expectedHash: hash }), false);
  assert.equal(verifyOtpHash({ userId: 'user-2', purpose: 'VERIFY_EMAIL', code: '482910', expectedHash: hash }), false);
  assert.equal(verifyOtpHash({ userId: 'user-1', purpose: 'RESET_PASSWORD', code: '482910', expectedHash: hash }), false);
});

test('validateOtpCode validates 6-digit strings', () => {
  assert.deepEqual(validateOtpCode(' 012345 '), { otp: '012345' });
  assert.ok(validateOtpCode('12345').error);
  assert.ok(validateOtpCode('12ab56').error);
  assert.ok(validateOtpCode('').error);
});

test('buildOtpMailContent escapes displayName HTML and sets subject by purpose', () => {
  const verifyMail = buildOtpMailContent({
    displayName: '<script>alert(1)</script>',
    code: '654321',
    purpose: 'VERIFY_EMAIL',
  });
  assert.match(verifyMail.subject, /xác minh/i);
  assert.ok(!verifyMail.html.includes('<script>'));
  assert.ok(verifyMail.html.includes('&lt;script&gt;'));

  const resetMail = buildOtpMailContent({
    displayName: 'Lãm',
    code: '112233',
    purpose: 'RESET_PASSWORD',
  });
  assert.match(resetMail.subject, /đặt lại mật khẩu/i);
  assert.ok(resetMail.text.includes('112233'));
});

test('sendOtpEmail supports SMTP transport and safe console fallback without SMTP', async () => {
  const sent = [];
  setTestEmailSink(null);

  const mockTransport = {
    async sendMail(payload) {
      sent.push(payload);
    },
  };
  const smtpRes = await sendOtpEmail(
    { to: 'reader@gmail.com', displayName: 'Test', code: '123456', purpose: 'VERIFY_EMAIL' },
    mockTransport
  );
  assert.equal(smtpRes.deliveryMode, 'smtp');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'reader@gmail.com');

  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;
  const prevGmailUser = process.env.GMAIL_USER;
  const prevGmailPass = process.env.GMAIL_APP_PASSWORD;
  const prevEnv = process.env.NODE_ENV;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  process.env.NODE_ENV = 'test';
  try {
    const fallbackRes = await sendOtpEmail({
      to: 'dev@gmail.com',
      displayName: 'Dev',
      code: '778899',
      purpose: 'RESET_PASSWORD',
    });
    assert.equal(fallbackRes.delivered, true);
    assert.equal(fallbackRes.deliveryMode, 'console-fallback');
  } finally {
    if (prevUser !== undefined) process.env.SMTP_USER = prevUser;
    if (prevPass !== undefined) process.env.SMTP_PASS = prevPass;
    if (prevGmailUser !== undefined) process.env.GMAIL_USER = prevGmailUser;
    if (prevGmailPass !== undefined) process.env.GMAIL_APP_PASSWORD = prevGmailPass;
    process.env.NODE_ENV = prevEnv;
  }
});

