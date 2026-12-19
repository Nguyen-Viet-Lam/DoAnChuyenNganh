const crypto = require('node:crypto');

function requestContext(req, res, next) {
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
}

module.exports = { requestContext };

