const crypto = require('node:crypto');

const AUTH_COOKIE_NAME = 'nv_token';
const CSRF_COOKIE_NAME = 'nv_csrf';
const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function parseCookies(cookieHeader = '') {
  if (!cookieHeader || typeof cookieHeader !== 'string') return {};
  const result = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function shouldUseSecureCookies(req) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.NODE_ENV === 'production'
    && Boolean(req?.secure || req?.get?.('x-forwarded-proto') === 'https');
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

function resolveCookieSameSite(req) {
  const configured = String(process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
  if (configured === 'none' && shouldUseSecureCookies(req)) return 'none';
  if (configured === 'strict') return 'strict';
  return 'lax';
}

function buildAuthCookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: resolveCookieSameSite(req),
    secure: shouldUseSecureCookies(req),
    path: '/api',
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  };
}

function buildCsrfCookieOptions(req) {
  return {
    httpOnly: false,
    sameSite: resolveCookieSameSite(req),
    secure: shouldUseSecureCookies(req),
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  };
}

function ensureCsrfCookie(req, res) {
  const cookies = parseCookies(req?.headers?.cookie);
  const existing = cookies[CSRF_COOKIE_NAME];
  const token = existing && /^[a-f0-9]{32,64}$/i.test(existing) ? existing : generateCsrfToken();
  res.cookie(CSRF_COOKIE_NAME, token, buildCsrfCookieOptions(req));
  return token;
}

function setAuthCookies(req, res, jwtToken) {
  res.cookie(AUTH_COOKIE_NAME, jwtToken, buildAuthCookieOptions(req));
  return ensureCsrfCookie(req, res);
}

function clearAuthCookies(req, res) {
  const authOpts = buildAuthCookieOptions(req);
  const csrfOpts = buildCsrfCookieOptions(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: authOpts.httpOnly,
    sameSite: authOpts.sameSite,
    secure: authOpts.secure,
    path: authOpts.path,
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: csrfOpts.httpOnly,
    sameSite: csrfOpts.sameSite,
    secure: csrfOpts.secure,
    path: csrfOpts.path,
  });
}

module.exports = {
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  buildAuthCookieOptions,
  buildCsrfCookieOptions,
  clearAuthCookies,
  ensureCsrfCookie,
  generateCsrfToken,
  parseCookies,
  setAuthCookies,
  shouldUseSecureCookies,
};

