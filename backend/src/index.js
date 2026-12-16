require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('node:crypto');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const authRoutes = require('./routes/auth');
const genreRoutes = require('./routes/genres');
const novelRoutes = require('./routes/novels');
const chapterRoutes = require('./routes/chapters');
const aiRoutes = require('./routes/ai');
const translationRoutes = require('./routes/translation');
const glossaryRoutes = require('./routes/glossary');
const editorRoutes = require('./routes/editor');
const qaRoutes = require('./routes/qa');
const adminRoutes = require('./routes/admin');
const projectRoutes = require('./routes/projects');
const publicRoutes = require('./routes/public');
const readingRoutes = require('./routes/reading');
const dashboardRoutes = require('./routes/dashboard');
const prisma = require('./prismaClient');

const app = express();
app.disable('x-powered-by');

if (process.env.TRUST_PROXY) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
}

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const corsError = new Error('Origin không được CORS cho phép');
    corsError.status = 403;
    return callback(corsError);
  },
}));
app.use(helmet());
app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '1mb' }));
app.use('/api', (req, res, next) => {
  req.requestId = req.get('x-request-id') || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  res.charset = 'utf-8';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const startedAt = Date.now();
  if (process.env.NODE_ENV !== 'test' || process.env.LOG_HTTP_REQUESTS === 'true') {
    res.on('finish', () => {
      console.log(JSON.stringify({
        level: res.statusCode >= 500 ? 'error' : 'info',
        type: 'http_request',
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      }));
    });
  }
  next();
});

const commonLimitOptions = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    message: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
    requestId: req.requestId,
  }),
};

app.use('/api', rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT) || 500,
}));
app.use([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/change-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
], rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 30,
}));
app.use(['/api/auth/resend-verification', '/api/auth/forgot-password'], rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.OTP_RATE_LIMIT) || 10,
}));
app.use('/api', rateLimit({
  ...commonLimitOptions,
  windowMs: 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT) || 20,
  skip: (req) => !/(?:\/translate|\/retranslate|\/ai\/test-connection|\/ai\/quick-translate)$/.test(req.path),
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/genres', genreRoutes);
app.use('/api/novels', novelRoutes);
app.use('/api', chapterRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', translationRoutes);
app.use('/api', glossaryRoutes);
app.use('/api/editor', editorRoutes);
app.use('/api/editor', qaRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/reading-progress', readingRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'NovelVerse AI Backend API is running' });
});

app.get('/api/health/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({ status: 'ready', database: 'connected' });
  } catch (error) {
    return res.status(503).json({ status: 'unavailable', database: 'disconnected' });
  }
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err?.status === 403) {
    return res.status(403).json({ message: err.message, requestId: req.requestId });
  }
  console.error(JSON.stringify({
    level: 'error',
    type: 'unhandled_error',
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl?.split('?')[0],
    name: errorName(err),
    message: err?.message || 'Unknown error',
  }));
  return res.status(500).json({ message: 'Đã xảy ra lỗi hệ thống', requestId: req.requestId });
});

function errorName(error) {
  return typeof error?.name === 'string' ? error.name : 'Error';
}

const PORT = process.env.PORT || 5000;
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET chưa được cấu hình');
}
if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET production phải có ít nhất 32 ký tự');
}
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server đang chạy tại cổng ${PORT}`);
  });
}

module.exports = app;
