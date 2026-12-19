import apiClient from '../config/apiClient';

export const authApi = {
  login: (email, password) => apiClient.post('/auth/login', { email, password }),
  register: (email, password, displayName) => apiClient.post('/auth/register', { email, password, displayName }),
  verifyEmail: (email, otp) => apiClient.post('/auth/verify-email', { email, otp }),
  resendVerification: (email) => apiClient.post('/auth/resend-verification', { email }),
  forgotPassword: (email) => apiClient.post('/auth/forgot-password', { email }),
  resetPassword: (email, otp, newPassword) => apiClient.post('/auth/reset-password', { email, otp, newPassword }),
  getMe: (config = {}) => apiClient.get('/auth/me', config),
  updateProfile: (displayName) => apiClient.put('/auth/profile', { displayName }),
  changePassword: (oldPassword, newPassword) => apiClient.put('/auth/change-password', { oldPassword, newPassword }),
  logout: () => apiClient.post('/auth/logout'),
};

