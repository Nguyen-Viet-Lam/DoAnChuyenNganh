class AppError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.extra = extra;
    if (extra.code) {
      this.code = extra.code;
    }
  }
}

function createHttpError(status, message, extra = {}) {
  return new AppError(status, message, extra);
}

function sendErrorResponse(res, error, fallbackMessage) {
  if (error instanceof AppError || (error && Number.isInteger(error.status) && error.status >= 400 && error.status < 600)) {
    return res.status(error.status).json({
      ...(error.extra || {}),
      ...(error.code ? { code: error.code } : {}),
      message: error.message,
    });
  }
  return res.status(500).json({ message: fallbackMessage });
}

module.exports = {
  AppError,
  createHttpError,
  sendErrorResponse,
};

