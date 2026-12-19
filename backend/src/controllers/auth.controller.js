const {
  parseChangePasswordDto,
  parseEmailOnlyDto,
  parseLoginDto,
  parseRegisterDto,
  parseResetPasswordDto,
  parseUpdateProfileDto,
  parseVerifyEmailDto,
} = require('../dto/auth.dto');
const authService = require('../services/auth.service');
const { sendErrorResponse } = require('../utils/appError');
const { clearAuthCookies, ensureCsrfCookie, setAuthCookies } = require('../utils/cookies');

function getCsrfToken(req, res) {
  const csrfToken = ensureCsrfCookie(req, res);
  return res.json({ csrfToken });
}

async function register(req, res) {
  const parsed = parseRegisterDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.registerUser({
      email: parsed.normalizedEmail,
      password: req.body.password,
      displayName: parsed.normalizedName,
    });
    return res.status(201).json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tạo tài khoản lúc này');
  }
}

async function verifyEmail(req, res) {
  const parsed = parseVerifyEmailDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.verifyEmailOtp(parsed);
    setAuthCookies(req, res, result.token);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể xác minh email lúc này');
  }
}

async function resendVerification(req, res) {
  const parsed = parseEmailOnlyDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.resendVerificationOtp(parsed);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể gửi lại mã OTP lúc này');
  }
}

async function forgotPassword(req, res) {
  const parsed = parseEmailOnlyDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.requestPasswordReset(parsed);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể xử lý yêu cầu đặt lại mật khẩu lúc này');
  }
}

async function resetPassword(req, res) {
  const parsed = parseResetPasswordDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.resetPasswordWithOtp(parsed);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể đặt lại mật khẩu lúc này');
  }
}

async function login(req, res) {
  const parsed = parseLoginDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.loginUser(parsed);
    setAuthCookies(req, res, result.token);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể đăng nhập lúc này');
  }
}

async function logout(req, res) {
  try {
    const result = await authService.logoutUser(req.user.sub);
    clearAuthCookies(req, res);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể đăng xuất lúc này');
  }
}

async function getMe(req, res) {
  try {
    const user = await authService.getCurrentUser(req.user.sub);
    return res.json(user);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải thông tin tài khoản');
  }
}

async function updateProfile(req, res) {
  const parsed = parseUpdateProfileDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.updateProfile(req.user.sub, parsed);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi cập nhật thông tin cá nhân');
  }
}

async function changePassword(req, res) {
  const parsed = parseChangePasswordDto(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await authService.changePassword(req.user.sub, parsed);
    setAuthCookies(req, res, result.token);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Lỗi khi đổi mật khẩu');
  }
}

module.exports = {
  changePassword,
  forgotPassword,
  getCsrfToken,
  getMe,
  login,
  logout,
  register,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail,
};

