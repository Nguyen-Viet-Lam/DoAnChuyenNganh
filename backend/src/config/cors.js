const cors = require('cors');

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsMiddleware = cors({
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-Id'],
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const corsError = new Error('Origin không được CORS cho phép');
    corsError.status = 403;
    return callback(corsError);
  },
});

module.exports = { allowedOrigins, corsMiddleware };
