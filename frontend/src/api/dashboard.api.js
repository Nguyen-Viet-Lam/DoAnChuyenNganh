import apiClient from '../config/apiClient';

export const dashboardApi = {
  getMine: () => apiClient.get('/dashboard/me'),
  getAdmin: () => apiClient.get('/dashboard/admin'),
};

