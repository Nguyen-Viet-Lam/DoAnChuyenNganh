import axios from 'axios';

const DEV_API_URL = `http://${window.location.hostname || 'localhost'}:5000/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? DEV_API_URL : 'http://localhost:5000/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Gắn JWT token vào request header nếu có
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const accountLocked = error.response?.data?.code === 'ACCOUNT_LOCKED';
    if ((error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) || accountLocked) {
      localStorage.removeItem('token');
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

export const editorApi = {
  // Lấy dữ liệu chương & các đoạn phục vụ editor
  getChapterEditor: (chapterId) => api.get(`/editor/chapters/${chapterId}/editor`),
  getChapterSegments: (chapterId) => api.get(`/chapters/${chapterId}/segments`),

  // Cập nhật bản dịch của đoạn (Auto-save + Optimistic Lock)
  updateSegment: (segmentId, data) => api.put(`/editor/segments/${segmentId}`, data),

  // Bật/tắt đánh dấu cần xem lại
  toggleReview: (segmentId) => api.put(`/editor/segments/${segmentId}/toggle-review`),

  // Dịch lại riêng đoạn đang chọn
  retranslateSegment: (segmentId, style, qualityProfile = 'balanced') => (
    api.post(`/segments/${segmentId}/retranslate`, { style, qualityProfile })
  ),

  // Hoàn tất biên tập toàn chương
  completeReview: (chapterId, force = false) => api.post(`/editor/chapters/${chapterId}/complete-review`, { force }),

  runQa: (chapterId) => api.post(`/editor/chapters/${chapterId}/qa/run`),
  getQa: (chapterId) => api.get(`/editor/chapters/${chapterId}/qa`),
  ignoreQaIssue: (issueId) => api.put(`/editor/qa-issues/${issueId}/ignore`),
  restoreQaIssue: (issueId) => api.put(`/editor/qa-issues/${issueId}/restore`),
  translateChapter: (chapterId, style = 'natural', resegment = false, mode = 'gemini', qualityProfile = 'balanced', async = true) => (
    api.post(`/chapters/${chapterId}/translate`, { style, resegment, mode, qualityProfile, async })
  ),
};

export const novelApi = {
  getNovels: (params) => api.get('/novels', { params }),
  getMyNovels: () => api.get('/novels/mine'),
  getNovel: (id) => api.get(`/novels/${id}`),
  createNovel: (data) => api.post('/novels', data),
  updateNovel: (id, data) => api.put(`/novels/${id}`, data),
  deleteNovel: (id) => api.delete(`/novels/${id}`),
};

export const chapterApi = {
  getChapters: (novelId) => api.get(`/novels/${novelId}/chapters`),
  getChapter: (id) => api.get(`/chapters/${id}`),
  createChapter: (novelId, data) => api.post(`/novels/${novelId}/chapters`, data),
  updateChapter: (id, data) => api.put(`/chapters/${id}`, data),
  deleteChapter: (id) => api.delete(`/chapters/${id}`),
  moveChapter: (novelId, id, direction) => api.patch(`/novels/${novelId}/chapters/${id}/move`, { direction }),
  setPublication: (id, action) => api.patch(`/chapters/${id}/publication`, { action }),
};

export const readerApi = {
  getNovels: (params) => api.get('/public/novels', { params }),
  getNovel: (id) => api.get(`/public/novels/${id}`),
  getChapter: (id) => api.get(`/public/chapters/${id}`),
};

export const readingProgressApi = {
  getAll: () => api.get('/reading-progress'),
  getNovel: (novelId) => api.get(`/reading-progress/${novelId}`),
  save: (novelId, data) => api.put(`/reading-progress/${novelId}`, data),
};

export const dashboardApi = {
  getMine: () => api.get('/dashboard/me'),
  getAdmin: () => api.get('/dashboard/admin'),
};

export const genreApi = {
  getGenres: () => api.get('/genres'),
};

export const glossaryApi = {
  getTerms: (novelId, params) => api.get(`/novels/${novelId}/glossary`, { params }),
  createTerm: (novelId, data) => api.post(`/novels/${novelId}/glossary`, data),
  updateTerm: (id, data) => api.put(`/glossary/${id}`, data),
  deleteTerm: (id) => api.delete(`/glossary/${id}`),
};

export const translationApi = {
  getStyles: () => api.get('/translation/styles'),
  getUsage: () => api.get('/translation/usage'),
  getCapabilities: () => api.get('/translation/capabilities'),
};

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (email, password, displayName) => api.post('/auth/register', { email, password, displayName }),
  verifyEmail: (email, otp) => api.post('/auth/verify-email', { email, otp }),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (email, otp, newPassword) => api.post('/auth/reset-password', { email, otp, newPassword }),
  getMe: () => api.get('/auth/me'),
  updateProfile: (displayName) => api.put('/auth/profile', { displayName }),
  changePassword: (oldPassword, newPassword) => api.put('/auth/change-password', { oldPassword, newPassword }),
  logout: () => api.post('/auth/logout'),
};

export const adminApi = {
  getUsers: (params) => api.get('/admin/users', { params }),
  setUserLocked: (id, isLocked) => api.patch(`/admin/users/${id}/lock`, { isLocked }),
};

export const projectApi = {
  getProjects: (params) => api.get('/projects', { params }),
  getDashboard: (id) => api.get(`/projects/${id}/dashboard`),
  updateSettings: (id, visibility) => api.patch(`/projects/${id}/settings`, { visibility }),
  addMember: (id, data) => api.post(`/projects/${id}/members`, data),
  updateMember: (id, memberId, role) => api.patch(`/projects/${id}/members/${memberId}`, { role }),
  removeMember: (id, memberId) => api.delete(`/projects/${id}/members/${memberId}`),
};

export default api;
