const crypto = require('node:crypto');
const nodemailer = require('nodemailer');

const OTP_TTL_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

let testEmailSink = null;

function setTestEmailSink(handler) {
  testEmailSink = typeof handler === 'function' ? handler : null;
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function getOtpHmacSecret() {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET chưa được cấu hình để tạo mã OTP an toàn');
  }
  return secret;
}

function hashOtpCode({ userId, purpose, code }) {
  const payload = `${String(userId)}:${String(purpose)}:${String(code || '').trim()}`;
  return crypto.createHmac('sha256', getOtpHmacSecret()).update(payload).digest('hex');
}

function verifyOtpHash({ userId, purpose, code, expectedHash }) {
  const computed = hashOtpCode({ userId, purpose, code });
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(String(expectedHash || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getSmtpConfig() {
  const user = String(process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const from = String(process.env.SMTP_FROM || user).trim();
  return {
    configured: Boolean(user && pass),
    host,
    port,
    secure: port === 465,
    user,
    pass,
    from,
  };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOtpMailContent({ displayName, code, purpose }) {
  const safeName = escapeHtml(displayName || 'bạn');
  const isVerify = purpose === 'VERIFY_EMAIL';
  const subject = isVerify
    ? '[NovelVerse AI] Mã OTP xác minh tài khoản Gmail'
    : '[NovelVerse AI] Mã OTP đặt lại mật khẩu';
  const actionText = isVerify
    ? 'xác minh địa chỉ email đăng ký tài khoản NovelVerse AI'
    : 'đặt lại mật khẩu đăng nhập NovelVerse AI';

  const text = [
    `Xin chào ${displayName || 'bạn'},`,
    '',
    `Mã OTP để ${actionText} của bạn là: ${code}`,
    `Mã có hiệu lực trong ${OTP_TTL_MINUTES} phút và không được chia sẻ cho bất kỳ ai.`,
    '',
    'Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2725;">
      <h2 style="margin-bottom: 12px;">NovelVerse AI</h2>
      <p>Xin chào <strong>${safeName}</strong>,</p>
      <p>Mã OTP để ${actionText} của bạn là:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px 18px; background: #f3f6f4; border-radius: 8px; display: inline-block; margin: 12px 0;">
        ${escapeHtml(code)}
      </div>
      <p style="color: #4b5550; font-size: 13px;">Mã có hiệu lực trong ${OTP_TTL_MINUTES} phút. Không chia sẻ mã này cho bất kỳ ai.</p>
      <p style="color: #6b7570; font-size: 12px;">Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.</p>
    </div>
  `;

  return { subject, text, html };
}

async function sendOtpEmail({ to, displayName, code, purpose }, transportOverride = null) {
  const { subject, text, html } = buildOtpMailContent({ displayName, code, purpose });

  if (testEmailSink) {
    await testEmailSink({ to, displayName, code, purpose, subject, deliveryMode: 'test-sink' });
    return { delivered: true, deliveryMode: 'test-sink' };
  }

  const smtp = getSmtpConfig();
  if (smtp.configured || transportOverride) {
    const transporter =
      transportOverride ||
      nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });
    await transporter.sendMail({
      from: smtp.from || smtp.user,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, deliveryMode: 'smtp' };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Chưa cấu hình SMTP_USER/SMTP_PASS để gửi Gmail trong môi trường production');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[MAIL-DEV-FALLBACK] purpose=${purpose} to=${to} otp=${code} (hết hạn sau ${OTP_TTL_MINUTES} phút)`
    );
  }
  return { delivered: true, deliveryMode: 'console-fallback' };
}

module.exports = {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  buildOtpMailContent,
  generateOtpCode,
  getSmtpConfig,
  hashOtpCode,
  sendOtpEmail,
  setTestEmailSink,
  verifyOtpHash,
};

