const jwt = require('jsonwebtoken');
const prisma = require('../prismaClient');
const { AUTH_COOKIE_NAME, parseCookies } = require('../utils/cookies');
const { verifyCsrfForCookieSession } = require('./csrf');

function extractAuthToken(req) {
  const header = req.headers?.authorization;
  if (header && header.startsWith('Bearer ')) {
    return { token: header.slice(7).trim(), source: 'bearer' };
  }
  const cookies = parseCookies(req.headers?.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    return { token: cookies[AUTH_COOKIE_NAME], source: 'cookie' };
  }
  return { token: null, source: null };
}

async function authenticate(req, res, next) {
  const { token, source } = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Thiếu token xác thực' });
  }

  if (source === 'cookie' && !verifyCsrfForCookieSession(req, res)) {
    return undefined;
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, isLocked: true, tokenVersion: true },
    });
    if (!user) return res.status(401).json({ message: 'Tài khoản không còn tồn tại' });
    if (user.isLocked) {
      return res.status(403).json({
        code: 'ACCOUNT_LOCKED',
        message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',
      });
    }
    if ((payload.tokenVersion ?? 0) !== user.tokenVersion) {
      return res.status(401).json({ message: 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.' });
    }

    req.user = { ...payload, sub: user.id, role: user.role, authSource: source };
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Yêu cầu quyền quản trị viên' });
  }
  next();
}

function requireContributor(req, res, next) {
  if (req.user?.role === 'ADMIN') return res.status(403).json({ message: 'Quản trị viên chỉ sử dụng chức năng quản trị, không tạo bản thảo hoặc dịch truyện.' });
  return next();
}

module.exports = { authenticate, extractAuthToken, requireAdmin, requireContributor };
