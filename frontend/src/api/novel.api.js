import apiClient from '../config/apiClient';

export const novelApi = {
  getNovels: (params) => apiClient.get('/novels', { params }),
  createNovel: (data) => apiClient.post('/novels', data),
  updateNovel: (id, data) => apiClient.put(`/novels/${id}`, data),
  deleteNovel: (id) => apiClient.delete(`/novels/${id}`),
};
