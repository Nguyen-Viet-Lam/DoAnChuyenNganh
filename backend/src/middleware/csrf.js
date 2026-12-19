const crypto = require('node:crypto');
const { allowedOrigins } = require('../config/cors');
const { CSRF_COOKIE_NAME, parseCookies } = require('../utils/cookies');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function tokensMatch(expected, provided) {
  if (!expected || !provided || typeof expected !== 'string' || typeof provided !== 'string') {
    return false;
  }
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isOriginAllowedIfPresent(req) {
  const origin = req.get?.('origin');
  if (origin) return allowedOrigins.includes(origin);
  return true;
}

function verifyCsrfForCookieSession(req, res) {
  if (!MUTATING_METHODS.has(req.method)) return true;

  if (!isOriginAllowedIfPresent(req)) {
    res.status(403).json({
      code: 'CSRF_ORIGIN_DENIED',
      message: 'Origin yêu cầu không hợp lệ cho phiên cookie.',
    });
    return false;
  }

  const cookies = parseCookies(req.headers?.cookie);
  const cookieToken = cookies[CSRF_COOKIE_NAME];
  const headerToken = req.get?.('x-csrf-token');

  if (!tokensMatch(cookieToken, headerToken)) {
    res.status(403).json({
      code: 'CSRF_INVALID',
      message: 'Phiên bảo mật CSRF không hợp lệ hoặc đã hết hạn. Vui lòng tải lại trang.',
    });
    return false;
  }
  return true;
}

module.exports = {
  MUTATING_METHODS,
  isOriginAllowedIfPresent,
  tokensMatch,
  verifyCsrfForCookieSession,
};

