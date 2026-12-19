function validateJwtConfig(env = process.env) {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET chưa được cấu hình');
  }
  if (env.NODE_ENV === 'production' && env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET production phải có ít nhất 32 ký tự');
  }
}

module.exports = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  JSON_BODY_LIMIT: process.env.JSON_BODY_LIMIT || '1mb',
  TRUST_PROXY: process.env.TRUST_PROXY || '',
  validateJwtConfig,
};

