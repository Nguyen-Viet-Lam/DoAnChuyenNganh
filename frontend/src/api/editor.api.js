import apiClient from '../config/apiClient';

export const editorApi = {
  getChapterEditor: (chapterId) => apiClient.get(`/editor/chapters/${chapterId}/editor`),
  getChapterSegments: (chapterId) => apiClient.get(`/chapters/${chapterId}/segments`),
  updateSegment: (segmentId, data) => apiClient.put(`/editor/segments/${segmentId}`, data),
  toggleReview: (segmentId) => apiClient.put(`/editor/segments/${segmentId}/toggle-review`),
  retranslateSegment: (segmentId, style, qualityProfile = 'balanced') => (
    apiClient.post(`/segments/${segmentId}/retranslate`, { style, qualityProfile })
  ),
  completeReview: (chapterId, force = false) => apiClient.post(`/editor/chapters/${chapterId}/complete-review`, { force }),
  runQa: (chapterId) => apiClient.post(`/editor/chapters/${chapterId}/qa/run`),
  ignoreQaIssue: (issueId) => apiClient.put(`/editor/qa-issues/${issueId}/ignore`),
  restoreQaIssue: (issueId) => apiClient.put(`/editor/qa-issues/${issueId}/restore`),
  translateChapter: (chapterId, style = 'natural', resegment = false, mode = 'gemini', qualityProfile = 'balanced', async = true) => (
    apiClient.post(`/chapters/${chapterId}/translate`, { style, resegment, mode, qualityProfile, async })
  ),
};
