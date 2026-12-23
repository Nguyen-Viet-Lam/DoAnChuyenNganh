import axios from 'axios';

const DEV_API_URL = `http://${window.location.hostname || 'localhost'}:5000/api`;
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? DEV_API_URL : '/api');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const CSRF_COOKIE_NAME = 'nv_csrf';

function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const value = trimmed.slice(prefix.length);
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return '';
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const MAX_GET_RETRIES = 2;
const RETRY_DELAY_MS = 3000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let csrfBootstrapPromise = null;

async function ensureCsrfToken() {
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing) return existing;
  if (!csrfBootstrapPromise) {
    csrfBootstrapPromise = apiClient
      .get('/auth/csrf', { skipSessionExpired: true })
      .then((res) => res.data?.csrfToken || readCookie(CSRF_COOKIE_NAME))
      .finally(() => {
        csrfBootstrapPromise = null;
      });
  }
  return csrfBootstrapPromise;
}

apiClient.interceptors.request.use(async (config) => {
  const method = String(config.method || 'GET').toUpperCase();
  if (MUTATING_METHODS.has(method)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME) || (await ensureCsrfToken());
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const method = String(config.method || 'GET').toUpperCase();
    const status = error.response?.status;
    const isColdStartError = !error.response || RETRYABLE_STATUSES.has(status);

    // Tự động thử lại nhẹ với request GET khi Render Free đang khởi động (cold-start 502/503/504)
    if (method === 'GET' && isColdStartError && (config.__retryCount || 0) < MAX_GET_RETRIES) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      await sleep(RETRY_DELAY_MS * config.__retryCount);
      return apiClient(config);
    }

    if (isColdStartError && !error.response?.data?.message) {
      error.message = 'Máy chủ đang khởi động lại, vui lòng thử lại sau vài giây.';
    }

    const accountLocked = error.response?.data?.code === 'ACCOUNT_LOCKED';
    const skipExpired = Boolean(config.skipSessionExpired);
    if (!skipExpired && ((status === 401 && !config.url?.includes('/auth/login')) || accountLocked)) {
      window.dispatchEvent(new CustomEvent('novelverse:session-expired', {
        detail: {
          message: accountLocked
            ? 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.'
            : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        },
      }));
    }
    return Promise.reject(error);
  }
);

export default apiClient;
