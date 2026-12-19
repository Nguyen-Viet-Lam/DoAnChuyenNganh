import apiClient from '../config/apiClient';

export const translationApi = {
  getStyles: () => apiClient.get('/translation/styles'),
  getUsage: () => apiClient.get('/translation/usage'),
  getCapabilities: () => apiClient.get('/translation/capabilities'),
};

