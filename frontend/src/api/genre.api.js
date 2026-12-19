import apiClient from '../config/apiClient';

export const genreApi = {
  getGenres: () => apiClient.get('/genres'),
};

