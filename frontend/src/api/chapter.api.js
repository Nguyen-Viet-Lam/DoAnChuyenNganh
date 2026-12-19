import apiClient from '../config/apiClient';

export const chapterApi = {
  getChapters: (novelId) => apiClient.get(`/novels/${novelId}/chapters`),
  getChapter: (id) => apiClient.get(`/chapters/${id}`),
  createChapter: (novelId, data) => apiClient.post(`/novels/${novelId}/chapters`, data),
  updateChapter: (id, data) => apiClient.put(`/chapters/${id}`, data),
  deleteChapter: (id) => apiClient.delete(`/chapters/${id}`),
  moveChapter: (novelId, id, direction) => apiClient.patch(`/novels/${novelId}/chapters/${id}/move`, { direction }),
  setPublication: (id, action) => apiClient.patch(`/chapters/${id}/publication`, { action }),
};

