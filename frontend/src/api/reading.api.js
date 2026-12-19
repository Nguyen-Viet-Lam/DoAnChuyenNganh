import apiClient from '../config/apiClient';

export const readingProgressApi = {
  getAll: () => apiClient.get('/reading-progress'),
  save: (novelId, data) => apiClient.put(`/reading-progress/${novelId}`, data),
};
