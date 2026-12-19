import apiClient from '../config/apiClient';

export const readerApi = {
  getNovels: (params) => apiClient.get('/public/novels', { params }),
  getNovel: (id) => apiClient.get(`/public/novels/${id}`),
  getChapter: (id) => apiClient.get(`/public/chapters/${id}`),
};

