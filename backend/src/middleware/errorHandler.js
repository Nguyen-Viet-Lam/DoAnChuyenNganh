function errorName(error) {
  return typeof error?.name === 'string' ? error.name : 'Error';
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err?.status === 403) {
    return res.status(403).json({ message: err.message, requestId: req.requestId });
  }
  if (err?.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({
      ...(err.code ? { code: err.code } : {}),
      message: err.message,
      requestId: req.requestId,
    });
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
}

module.exports = { errorHandler };

