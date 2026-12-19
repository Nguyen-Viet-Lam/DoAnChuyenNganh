import apiClient from '../config/apiClient';

export const adminApi = {
  getUsers: (params) => apiClient.get('/admin/users', { params }),
  setUserLocked: (id, isLocked, options = {}) =>
    apiClient.patch(`/admin/users/${id}/lock`, {
      isLocked,
      reason: options.reason,
      notifyEmail: options.notifyEmail !== false,
    }),
  setNovelSuspension: (id, isSuspended, options = {}) =>
    apiClient.patch(`/admin/novels/${id}/suspension`, {
      isSuspended,
      reason: options.reason,
      notifyEmail: options.notifyEmail !== false,
    }),
  getModerationLogs: (params) => apiClient.get('/admin/moderation-logs', { params }),
};
