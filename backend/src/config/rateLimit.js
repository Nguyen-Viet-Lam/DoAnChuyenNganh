const { rateLimit } = require('express-rate-limit');

const commonLimitOptions = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    message: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
    requestId: req.requestId,
  }),
};

const apiRateLimiter = rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT) || 500,
});

const authRateLimiter = rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 30,
});

const otpRateLimiter = rateLimit({
  ...commonLimitOptions,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.OTP_RATE_LIMIT) || 10,
});

const aiRateLimiter = rateLimit({
  ...commonLimitOptions,
  windowMs: 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT) || 20,
  skip: (req) => !/(?:\/translate|\/retranslate|\/ai\/test-connection|\/ai\/quick-translate)$/.test(req.path),
});

module.exports = {
  aiRateLimiter,
  apiRateLimiter,
  authRateLimiter,
  otpRateLimiter,
};

