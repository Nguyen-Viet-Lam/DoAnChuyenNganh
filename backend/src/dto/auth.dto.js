const { normalizeEmail, validateOtpCode, validateRegistration } = require('../utils/validation');

function toUserResponseDto(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    emailVerified: Boolean(user.emailVerified),
    ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
  };
}

function parseRegisterDto(body = {}) {
  const { email, password, displayName } = body;
  return validateRegistration({ email, password, displayName });
}

function parseLoginDto(body = {}) {
  const email = normalizeEmail(body.email);
  const password = body.password;
  if (!email || !password) {
    return { error: 'Thiếu email hoặc mật khẩu' };
  }
  return { email, password };
}

function parseVerifyEmailDto(body = {}) {
  const email = normalizeEmail(body.email);
  const otpCheck = validateOtpCode(body.otp);
  if (!email) return { error: 'Thiếu email cần xác minh' };
  if (otpCheck.error) return { error: otpCheck.error };
  return { email, otp: otpCheck.otp };
}

function parseEmailOnlyDto(body = {}, emptyMessage = 'Vui lòng nhập địa chỉ email') {
  const email = normalizeEmail(body.email);
  if (!email) return { error: emptyMessage };
  return { email };
}

function parseResetPasswordDto(body = {}) {
  const email = normalizeEmail(body.email);
  const otpCheck = validateOtpCode(body.otp);
  const newPassword = body.newPassword;
  if (!email) return { error: 'Thiếu địa chỉ email' };
  if (otpCheck.error) return { error: otpCheck.error };
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    return { error: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' };
  }
  return { email, otp: otpCheck.otp, newPassword };
}

function parseUpdateProfileDto(body = {}) {
  const { displayName } = body;
  if (!displayName || !displayName.trim() || displayName.trim().length > 80) {
    return { error: 'Vui lòng cung cấp tên hiển thị hợp lệ' };
  }
  return { displayName: displayName.trim() };
}

function parseChangePasswordDto(body = {}) {
  const { oldPassword, newPassword } = body;
  if (!oldPassword || !newPassword) {
    return { error: 'Vui lòng cung cấp mật khẩu cũ và mật khẩu mới' };
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return { error: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' };
  }
  return { oldPassword, newPassword };
}

module.exports = {
  parseChangePasswordDto,
  parseEmailOnlyDto,
  parseLoginDto,
  parseRegisterDto,
  parseResetPasswordDto,
  parseUpdateProfileDto,
  parseVerifyEmailDto,
  toUserResponseDto,
};

