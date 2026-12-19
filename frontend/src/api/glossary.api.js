import apiClient from '../config/apiClient';

export const glossaryApi = {
  createTerm: (novelId, data) => apiClient.post(`/novels/${novelId}/glossary`, data),
  updateTerm: (id, data) => apiClient.put(`/glossary/${id}`, data),
  deleteTerm: (id) => apiClient.delete(`/glossary/${id}`),
};
