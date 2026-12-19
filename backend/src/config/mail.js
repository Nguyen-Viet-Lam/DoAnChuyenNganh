const OTP_TTL_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

function getSmtpConfig(env = process.env) {
  const user = String(env.SMTP_USER || env.GMAIL_USER || '').trim();
  const pass = String(env.SMTP_PASS || env.GMAIL_APP_PASSWORD || '').trim();
  const host = String(env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(env.SMTP_PORT) || 465;
  const from = String(env.SMTP_FROM || user).trim();
  return {
    configured: Boolean(user && pass),
    host,
    port,
    secure: port === 465,
    user,
    pass,
    from,
  };
}

module.exports = {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
  getSmtpConfig,
};

