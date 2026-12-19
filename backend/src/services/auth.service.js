const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { JWT_EXPIRES_IN } = require('../config/env');
const {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
} = require('../config/mail');
const { OTP_PURPOSES } = require('../entities/enums');
const { toUserResponseDto } = require('../dto/auth.dto');
const userRepository = require('../repositories/user.repository');
const otpRepository = require('../repositories/otp.repository');
const {
  generateOtpCode,
  hashOtpCode,
  sendOtpEmail,
  verifyOtpHash,
} = require('./emailService');
const { createHttpError } = require('../utils/appError');

const SALT_ROUNDS = 10;

function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

async function createAndSendOtp({ user, purpose, enforceCooldown = false }) {
  const now = new Date();
  if (enforceCooldown) {
    const latest = await otpRepository.findLatestOtpByUserAndPurpose(user.id, purpose);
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

  await otpRepository.replaceActiveOtp({
    userId: user.id,
    purpose,
    codeHash,
    expiresAt,
    now,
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
  const activeOtp = await otpRepository.findActiveOtp({ userId, purpose, now });
  if (!activeOtp) {
    throw createHttpError(400, 'Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng gửi lại mã mới.');
  }
  if (activeOtp.attempts >= OTP_MAX_ATTEMPTS) {
    throw createHttpError(429, 'Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.');
  }

  const isMatch = verifyOtpHash({
    userId,
    purpose,
    code,
    expectedHash: activeOtp.codeHash,
  });
  if (!isMatch) {
    await otpRepository.incrementOtpAttempts(activeOtp.id);
    throw createHttpError(400, 'Mã OTP không chính xác');
  }

  return activeOtp;
}

async function registerUser({ email, password, displayName }) {
  const existing = await userRepository.findUserByEmail(email);
  if (existing) {
    throw createHttpError(409, 'Email đã được sử dụng');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  let user;
  try {
    user = await userRepository.createUser({
      email,
      passwordHash,
      displayName,
      emailVerified: false,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw createHttpError(409, 'Email đã được sử dụng');
    }
    throw error;
  }

  const mailResult = await createAndSendOtp({ user, purpose: OTP_PURPOSES.VERIFY_EMAIL });
  return {
    ...toUserResponseDto(user),
    requiresVerification: true,
    deliveryMode: mailResult.deliveryMode,
    message:
      mailResult.deliveryMode === 'smtp-failed'
        ? 'Đã tạo tài khoản nhưng chưa gửi được Gmail. Vui lòng bấm Gửi lại mã OTP.'
        : 'Đã tạo tài khoản. Vui lòng nhập mã OTP 6 số gửi về Gmail để kích hoạt.',
  };
}

async function verifyEmailOtp({ email, otp }) {
  const user = await userRepository.findUserByEmail(email);
  if (!user) throw createHttpError(400, 'Email hoặc mã OTP không hợp lệ');
  if (user.isLocked) throw createHttpError(403, 'Tài khoản đã bị khóa');
  if (user.emailVerified) {
    throw createHttpError(400, 'Email này đã được xác minh trước đó. Vui lòng đăng nhập.');
  }

  const otpRecord = await verifyActiveOtpRecord({
    userId: user.id,
    purpose: OTP_PURPOSES.VERIFY_EMAIL,
    code: otp,
  });

  const updatedUser = await userRepository.verifyUserEmailAndConsumeOtp({
    userId: user.id,
    otpId: otpRecord.id,
    verifiedAt: new Date(),
  });

  const token = signAuthToken(updatedUser);
  return {
    message: 'Xác minh email thành công',
    token,
    user: toUserResponseDto(updatedUser),
  };
}

async function resendVerificationOtp({ email }) {
  const user = await userRepository.findUserByEmail(email);
  if (!user) {
    return { message: 'Nếu email chưa xác minh tồn tại trong hệ thống, mã OTP mới đã được gửi.' };
  }
  if (user.isLocked) throw createHttpError(403, 'Tài khoản đã bị khóa');
  if (user.emailVerified) {
    return { alreadyVerified: true, message: 'Email đã được xác minh. Bạn có thể đăng nhập ngay.' };
  }

  const mailResult = await createAndSendOtp({
    user,
    purpose: OTP_PURPOSES.VERIFY_EMAIL,
    enforceCooldown: true,
  });
  if (mailResult.cooldownRemaining) {
    throw createHttpError(429, `Vui lòng chờ ${mailResult.cooldownRemaining} giây trước khi gửi lại mã OTP.`);
  }

  return {
    message: 'Đã gửi lại mã OTP xác minh về email.',
    deliveryMode: mailResult.deliveryMode,
  };
}

async function requestPasswordReset({ email }) {
  const neutralMessage = 'Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi.';
  const user = await userRepository.findUserByEmail(email);
  if (!user || user.isLocked) {
    return { message: neutralMessage };
  }

  const mailResult = await createAndSendOtp({
    user,
    purpose: OTP_PURPOSES.RESET_PASSWORD,
    enforceCooldown: true,
  });
  if (mailResult.cooldownRemaining) {
    throw createHttpError(429, `Vui lòng chờ ${mailResult.cooldownRemaining} giây trước khi yêu cầu mã mới.`);
  }

  return {
    message: neutralMessage,
    deliveryMode: mailResult.deliveryMode,
  };
}

async function resetPasswordWithOtp({ email, otp, newPassword }) {
  const user = await userRepository.findUserByEmail(email);
  if (!user) throw createHttpError(400, 'Email hoặc mã OTP không hợp lệ');
  if (user.isLocked) throw createHttpError(403, 'Tài khoản đã bị khóa');

  const otpRecord = await verifyActiveOtpRecord({
    userId: user.id,
    purpose: OTP_PURPOSES.RESET_PASSWORD,
    code: otp,
  });

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await userRepository.resetUserPasswordAndConsumeOtp({
    userId: user.id,
    otpId: otpRecord.id,
    passwordHash,
    emailVerifiedAt: user.emailVerifiedAt,
    now: new Date(),
  });

  return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' };
}

async function loginUser({ email, password }) {
  const user = await userRepository.findUserByEmail(email);
  if (!user) throw createHttpError(401, 'Email hoặc mật khẩu không đúng');
  if (user.isLocked) throw createHttpError(403, 'Tài khoản đã bị khóa');

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) throw createHttpError(401, 'Email hoặc mật khẩu không đúng');

  if (!user.emailVerified) {
    throw createHttpError(403, 'Tài khoản chưa xác minh Gmail. Vui lòng nhập mã OTP đã gửi về email.', {
      code: 'EMAIL_NOT_VERIFIED',
      email: user.email,
    });
  }

  return { token: signAuthToken(user) };
}

async function logoutUser(userId) {
  await userRepository.incrementUserTokenVersion(userId);
  return { message: 'Đăng xuất thành công' };
}

async function getCurrentUser(userId) {
  const user = await userRepository.findUserById(userId);
  if (!user) throw createHttpError(404, 'Không tìm thấy người dùng');
  return toUserResponseDto(user);
}

async function updateProfile(userId, { displayName }) {
  const updated = await userRepository.updateUserDisplayName(userId, displayName);
  return {
    message: 'Cập nhật thông tin cá nhân thành công',
    data: updated,
  };
}

async function changePassword(userId, { oldPassword, newPassword }) {
  const user = await userRepository.findUserById(userId);
  if (!user) throw createHttpError(404, 'Không tìm thấy người dùng');

  const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!isValid) throw createHttpError(401, 'Mật khẩu hiện tại không chính xác');

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const updatedUser = await userRepository.updateUserPasswordAndTokenVersion(user.id, passwordHash);
  const token = signAuthToken(updatedUser);

  return { message: 'Đổi mật khẩu thành công', token };
}

module.exports = {
  changePassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resendVerificationOtp,
  resetPasswordWithOtp,
  updateProfile,
  verifyEmailOtp,
};

