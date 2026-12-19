import apiClient from '../config/apiClient';

export const projectApi = {
  getProjects: (params) => apiClient.get('/projects', { params }),
  getDashboard: (id) => apiClient.get(`/projects/${id}/dashboard`),
  updateSettings: (id, visibility) => apiClient.patch(`/projects/${id}/settings`, { visibility }),
  addMember: (id, data) => apiClient.post(`/projects/${id}/members`, data),
  updateMember: (id, memberId, role) => apiClient.patch(`/projects/${id}/members/${memberId}`, { role }),
  removeMember: (id, memberId) => apiClient.delete(`/projects/${id}/members/${memberId}`),
};

