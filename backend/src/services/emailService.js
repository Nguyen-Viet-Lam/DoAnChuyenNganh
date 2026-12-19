const crypto = require('node:crypto');
const nodemailer = require('nodemailer');
const {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  getSmtpConfig,
} = require('../config/mail');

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

const ADMIN_NOTICE_META = Object.freeze({
  LOCK_USER: {
    subject: '[NovelVerse AI] Thông báo tạm khóa tài khoản',
    heading: 'Tài khoản của bạn đã bị tạm khóa',
    intro: 'Quản trị viên hệ thống NovelVerse AI vừa tạm khóa quyền truy cập tài khoản của bạn.',
    accent: '#b91c1c',
    badge: 'Tạm khóa tài khoản',
  },
  UNLOCK_USER: {
    subject: '[NovelVerse AI] Thông báo mở khóa tài khoản',
    heading: 'Tài khoản của bạn đã được mở khóa',
    intro: 'Tài khoản NovelVerse AI của bạn đã được quản trị viên khôi phục quyền hoạt động.',
    accent: '#0f766e',
    badge: 'Mở khóa tài khoản',
  },
  SUSPEND_NOVEL: {
    subject: '[NovelVerse AI] Thông báo đình chỉ hiển thị tác phẩm',
    heading: 'Tác phẩm của bạn đã bị tạm đình chỉ',
    intro: 'Quản trị viên đã tạm đình chỉ hiển thị công khai một tác phẩm thuộc dự án của bạn.',
    accent: '#b45309',
    badge: 'Đình chỉ tác phẩm',
  },
  RESTORE_NOVEL: {
    subject: '[NovelVerse AI] Thông báo khôi phục hiển thị tác phẩm',
    heading: 'Tác phẩm của bạn đã được khôi phục',
    intro: 'Quản trị viên đã gỡ bỏ trạng thái đình chỉ cho tác phẩm của bạn trên NovelVerse AI.',
    accent: '#0f766e',
    badge: 'Khôi phục tác phẩm',
  },
});

function buildAdminNoticeMailContent({ displayName, action, targetLabel, reason }) {
  const meta = ADMIN_NOTICE_META[action] || ADMIN_NOTICE_META.SUSPEND_NOVEL;
  const safeName = escapeHtml(displayName || 'bạn');
  const safeTarget = escapeHtml(targetLabel || '');
  const safeReason = escapeHtml(reason || 'Không có ghi chú bổ sung');

  const text = [
    `Xin chào ${displayName || 'bạn'},`,
    '',
    meta.intro,
    targetLabel ? `Đối tượng áp dụng: ${targetLabel}` : '',
    `Lý do / ghi chú từ quản trị viên: ${reason || 'Không có ghi chú bổ sung'}`,
    '',
    'Nếu bạn cần giải trình hoặc hỗ trợ thêm, vui lòng phản hồi trực tiếp email này hoặc liên hệ quản trị viên NovelVerse AI.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #18201d; border: 1px solid #d7e2dd; border-radius: 14px; overflow: hidden;">
      <div style="background: #18201d; color: #e3e2da; padding: 20px 24px;">
        <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #9fc7b8;">NovelVerse AI · Thông báo kiểm duyệt</div>
        <h2 style="margin: 8px 0 0; font-size: 20px;">${escapeHtml(meta.heading)}</h2>
      </div>
      <div style="padding: 22px 24px; background: #ffffff;">
        <p style="margin-top: 0;">Xin chào <strong>${safeName}</strong>,</p>
        <p style="line-height: 1.6; color: #33413c;">${escapeHtml(meta.intro)}</p>
        <div style="margin: 16px 0; padding: 14px 16px; border-radius: 10px; background: #f4f7f5; border-left: 4px solid ${meta.accent};">
          <div style="font-size: 12px; font-weight: bold; color: ${meta.accent}; text-transform: uppercase; margin-bottom: 6px;">${escapeHtml(meta.badge)}</div>
          ${safeTarget ? `<div style="margin-bottom: 6px;"><strong>Đối tượng:</strong> ${safeTarget}</div>` : ''}
          <div><strong>Lý do / ghi chú:</strong> ${safeReason}</div>
        </div>
        <p style="font-size: 13px; color: #52635c; line-height: 1.6; margin-bottom: 0;">
          Nếu bạn có thắc mắc hoặc cần khiếu nại, vui lòng phản hồi email này để làm việc với quản trị viên NovelVerse AI.
        </p>
      </div>
    </div>
  `;

  return { subject: meta.subject, text, html };
}

async function sendAdminNoticeEmail(
  { to, displayName, action, targetLabel, reason },
  transportOverride = null
) {
  if (!to) {
    return { delivered: false, deliveryMode: 'skipped', error: 'Thiếu địa chỉ email người nhận' };
  }

  const { subject, text, html } = buildAdminNoticeMailContent({
    displayName,
    action,
    targetLabel,
    reason,
  });

  if (testEmailSink) {
    await testEmailSink({ to, displayName, action, targetLabel, reason, subject, deliveryMode: 'test-sink' });
    return { delivered: true, deliveryMode: 'test-sink' };
  }

  const smtp = getSmtpConfig();
  if (smtp.configured || transportOverride) {
    try {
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
    } catch (error) {
      return { delivered: false, deliveryMode: 'smtp-error', error: error.message };
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[MAIL-ADMIN-DEV-FALLBACK] action=${action} to=${to} target="${targetLabel}" reason="${reason}"`
    );
  }
  return { delivered: true, deliveryMode: 'console-fallback' };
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
  buildAdminNoticeMailContent,
  buildOtpMailContent,
  generateOtpCode,
  getSmtpConfig,
  hashOtpCode,
  sendAdminNoticeEmail,
  sendOtpEmail,
  setTestEmailSink,
  verifyOtpHash,
};

