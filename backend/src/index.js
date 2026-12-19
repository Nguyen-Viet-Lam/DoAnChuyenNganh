require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const { JSON_BODY_LIMIT, PORT, TRUST_PROXY, validateJwtConfig } = require('./config/env');
const prisma = require('./config/database');
const { corsMiddleware } = require('./config/cors');
const {
  aiRateLimiter,
  apiRateLimiter,
  authRateLimiter,
  otpRateLimiter,
} = require('./config/rateLimit');
const { requestContext } = require('./middleware/requestContext');
const { errorHandler } = require('./middleware/errorHandler');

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

validateJwtConfig();

const app = express();
app.disable('x-powered-by');

if (TRUST_PROXY) {
  app.set('trust proxy', Number(TRUST_PROXY) || TRUST_PROXY);
}

app.use(corsMiddleware);
app.use(helmet());
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use('/api', requestContext);

app.use('/api', apiRateLimiter);
app.use([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/change-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
], authRateLimiter);
app.use(['/api/auth/resend-verification', '/api/auth/forgot-password'], otpRateLimiter);
app.use('/api', aiRateLimiter);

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
  } catch {
    return res.status(503).json({ status: 'unavailable', database: 'disconnected' });
  }
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server đang chạy tại cổng ${PORT}`);
  });
}

module.exports = app;
