import apiClient from '../config/apiClient';

export const aiApi = {
  testConnection: () => apiClient.get('/ai/test-connection'),
  getLocalStatus: () => apiClient.get('/ai/local-status'),
  getDatasetSummary: () => apiClient.get('/ai/dataset/export'),
  downloadDatasetSplit: (split = 'train') => (
    apiClient.get('/ai/dataset/export', {
      params: { download: '1', split },
      responseType: 'blob',
    })
  ),
  quickTranslate: (data) => apiClient.post('/ai/quick-translate', data),
};

