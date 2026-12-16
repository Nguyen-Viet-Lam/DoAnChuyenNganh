const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { normalizeEmail, validateOtpCode, validateRegistration } = require('../utils/validation');
const {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  generateOtpCode,
  hashOtpCode,
  sendOtpEmail,
  verifyOtpHash,
} = require('../services/emailService');

const router = express.Router();
const SALT_ROUNDS = 10;

function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function createAndSendOtp({ user, purpose, enforceCooldown = false }) {
  const now = new Date();
  if (enforceCooldown) {
    const latest = await prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (latest) {
      const elapsedSeconds = Math.floor((now.getTime() - latest.createdAt.getTime()) / 1000);
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        return {
          cooldownRemaining: OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds,
        };
      }
    }
  }

  const code = generateOtpCode();
  const codeHash = hashOtpCode({ userId: user.id, purpose, code });
  const expiresAt = new Date(now.getTime() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.emailOtp.updateMany({
      where: { userId: user.id, purpose, usedAt: null },
      data: { usedAt: now },
    });
    await tx.emailOtp.create({
      data: {
        userId: user.id,
        purpose,
        codeHash,
        expiresAt,
      },
    });
  });

  try {
    const result = await sendOtpEmail({
      to: user.email,
      displayName: user.displayName,
      code,
      purpose,
    });
    return { deliveryMode: result.deliveryMode };
  } catch (err) {
    console.error('[AUTH_MAIL_ERROR]', err?.message || 'Send OTP failed');
    return { deliveryMode: 'smtp-failed' };
  }
}

async function verifyActiveOtpRecord({ userId, purpose, code }) {
  const now = new Date();
  const activeOtp = await prisma.emailOtp.findFirst({
    where: {
      userId,
      purpose,
      usedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!activeOtp) {
    return { status: 400, error: 'Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng gửi lại mã mới.' };
  }

  if (activeOtp.attempts >= OTP_MAX_ATTEMPTS) {
    return { status: 429, error: 'Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.' };
  }

  const isMatch = verifyOtpHash({
    userId,
    purpose,
    code,
    expectedHash: activeOtp.codeHash,
  });
  if (!isMatch) {
    await prisma.emailOtp.update({
      where: { id: activeOtp.id },
      data: { attempts: { increment: 1 } },
    });
    return { status: 400, error: 'Mã OTP không chính xác' };
  }

  return { otpRecord: activeOtp };
}

router.post('/register', async (req, res) => {
  const { email, password, displayName } = req.body;
  const validation = validateRegistration({ email, password, displayName });
  if (validation.error) return res.status(400).json({ message: validation.error });

  try {
    const existing = await prisma.user.findUnique({ where: { email: validation.normalizedEmail } });
    if (existing) return res.status(409).json({ message: 'Email đã được sử dụng' });

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        email: validation.normalizedEmail,
        passwordHash,
        displayName: validation.normalizedName,
        emailVerified: false,
      },
    });

    const mailResult = await createAndSendOtp({ user, purpose: 'VERIFY_EMAIL' });

    return res.status(201).json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      emailVerified: user.emailVerified,
      requiresVerification: true,
      deliveryMode: mailResult.deliveryMode,
      message:
        mailResult.deliveryMode === 'smtp-failed'
          ? 'Đã tạo tài khoản nhưng chưa gửi được Gmail. Vui lòng bấm Gửi lại mã OTP.'
          : 'Đã tạo tài khoản. Vui lòng nhập mã OTP 6 số gửi về Gmail để kích hoạt.',
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: 'Email đã được sử dụng' });
    return res.status(500).json({ message: 'Không thể tạo tài khoản lúc này' });
  }
});

router.post('/verify-email', async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  const otpValidation = validateOtpCode(req.body?.otp);
  if (!normalizedEmail) return res.status(400).json({ message: 'Thiếu email cần xác minh' });
  if (otpValidation.error) return res.status(400).json({ message: otpValidation.error });

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return res.status(400).json({ message: 'Email hoặc mã OTP không hợp lệ' });
    if (user.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
    if (user.emailVerified) {
      return res.status(400).json({ message: 'Email này đã được xác minh trước đó. Vui lòng đăng nhập.' });
    }

    const otpCheck = await verifyActiveOtpRecord({
      userId: user.id,
      purpose: 'VERIFY_EMAIL',
      code: otpValidation.otp,
    });
    if (otpCheck.error) return res.status(otpCheck.status).json({ message: otpCheck.error });

    const now = new Date();
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.emailOtp.update({
        where: { id: otpCheck.otpRecord.id },
        data: { usedAt: now },
      });
      return tx.user.update({
        where: { id: user.id },
        data: { emailVerified: true, emailVerifiedAt: now },
        select: { id: true, email: true, displayName: true, role: true, emailVerified: true, tokenVersion: true },
      });
    });

    const token = signAuthToken(updatedUser);
    return res.json({
      message: 'Xác minh email thành công',
      token,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        displayName: updatedUser.displayName,
        role: updatedUser.role,
        emailVerified: updatedUser.emailVerified,
      },
    });
  } catch {
    return res.status(500).json({ message: 'Không thể xác minh email lúc này' });
  }
});

router.post('/resend-verification', async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  if (!normalizedEmail) return res.status(400).json({ message: 'Vui lòng nhập địa chỉ email' });

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.json({ message: 'Nếu email chưa xác minh tồn tại trong hệ thống, mã OTP mới đã được gửi.' });
    }
    if (user.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
    if (user.emailVerified) {
      return res.json({ alreadyVerified: true, message: 'Email đã được xác minh. Bạn có thể đăng nhập ngay.' });
    }

    const mailResult = await createAndSendOtp({
      user,
      purpose: 'VERIFY_EMAIL',
      enforceCooldown: true,
    });
    if (mailResult.cooldownRemaining) {
      return res.status(429).json({
        message: `Vui lòng chờ ${mailResult.cooldownRemaining} giây trước khi gửi lại mã OTP.`,
      });
    }

    return res.json({
      message: 'Đã gửi lại mã OTP xác minh về email.',
      deliveryMode: mailResult.deliveryMode,
    });
  } catch {
    return res.status(500).json({ message: 'Không thể gửi lại mã OTP lúc này' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  if (!normalizedEmail) return res.status(400).json({ message: 'Vui lòng nhập địa chỉ email' });

  const neutralMessage = 'Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi.';
  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user || user.isLocked) {
      return res.json({ message: neutralMessage });
    }

    const mailResult = await createAndSendOtp({
      user,
      purpose: 'RESET_PASSWORD',
      enforceCooldown: true,
    });
    if (mailResult.cooldownRemaining) {
      return res.status(429).json({
        message: `Vui lòng chờ ${mailResult.cooldownRemaining} giây trước khi yêu cầu mã mới.`,
      });
    }

    return res.json({
      message: neutralMessage,
      deliveryMode: mailResult.deliveryMode,
    });
  } catch {
    return res.status(500).json({ message: 'Không thể xử lý yêu cầu đặt lại mật khẩu lúc này' });
  }
});

router.post('/reset-password', async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  const otpValidation = validateOtpCode(req.body?.otp);
  const newPassword = req.body?.newPassword;

  if (!normalizedEmail) return res.status(400).json({ message: 'Thiếu địa chỉ email' });
  if (otpValidation.error) return res.status(400).json({ message: otpValidation.error });
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ message: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return res.status(400).json({ message: 'Email hoặc mã OTP không hợp lệ' });
    if (user.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa' });

    const otpCheck = await verifyActiveOtpRecord({
      userId: user.id,
      purpose: 'RESET_PASSWORD',
      code: otpValidation.otp,
    });
    if (otpCheck.error) return res.status(otpCheck.status).json({ message: otpCheck.error });

    const now = new Date();
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.$transaction(async (tx) => {
      await tx.emailOtp.update({
        where: { id: otpCheck.otpRecord.id },
        data: { usedAt: now },
      });
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
          emailVerified: true,
          emailVerifiedAt: user.emailVerifiedAt || now,
        },
      });
    });

    return res.json({ message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' });
  } catch {
    return res.status(500).json({ message: 'Không thể đặt lại mật khẩu lúc này' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Thiếu email hoặc mật khẩu' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
    if (!user) return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
    if (user.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa' });

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });

    if (!user.emailVerified) {
      return res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
        message: 'Tài khoản chưa xác minh Gmail. Vui lòng nhập mã OTP đã gửi về email.',
      });
    }

    const token = signAuthToken(user);

    return res.json({ token });
  } catch {
    return res.status(500).json({ message: 'Không thể đăng nhập lúc này' });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    await prisma.user.update({
      where: { id: req.user.sub },
      data: { tokenVersion: { increment: 1 } },
    });
    return res.json({ message: 'Đăng xuất thành công' });
  } catch {
    return res.status(500).json({ message: 'Không thể đăng xuất lúc này' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } });
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    return res.json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      emailVerified: user.emailVerified,
    });
  } catch {
    return res.status(500).json({ message: 'Không thể tải thông tin tài khoản' });
  }
});

// Cập nhật thông tin cá nhân (displayName)
router.put('/profile', authenticate, async (req, res) => {
  const { displayName } = req.body;
  if (!displayName || !displayName.trim() || displayName.trim().length > 80) {
    return res.status(400).json({ message: 'Vui lòng cung cấp tên hiển thị hợp lệ' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: req.user.sub },
      data: { displayName: displayName.trim() },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        emailVerified: true,
        updatedAt: true,
      },
    });

    return res.json({
      message: 'Cập nhật thông tin cá nhân thành công',
      data: updated,
    });
  } catch {
    return res.status(500).json({ message: 'Lỗi khi cập nhật thông tin cá nhân' });
  }
});

// Đổi mật khẩu
router.put('/change-password', authenticate, async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    return res.status(400).json({ message: 'Vui lòng cung cấp mật khẩu cũ và mật khẩu mới' });
  }

  if (newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ message: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } });
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ message: 'Mật khẩu hiện tại không chính xác' });
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
      select: { id: true, role: true, tokenVersion: true },
    });
    const token = signAuthToken(updatedUser);

    return res.json({ message: 'Đổi mật khẩu thành công', token });
  } catch {
    return res.status(500).json({ message: 'Lỗi khi đổi mật khẩu' });
  }
});

module.exports = router;
