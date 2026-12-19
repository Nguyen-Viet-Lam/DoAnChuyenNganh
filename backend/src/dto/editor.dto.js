const { summarizeSegments } = require('../services/chapterStateService');

function parseUpdateSegmentDto(body = {}) {
  const { translatedText, needsReview, expectedUpdatedAt } = body;

  let expectedDate = null;
  if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== null && expectedUpdatedAt !== '') {
    expectedDate = new Date(expectedUpdatedAt);
    if (Number.isNaN(expectedDate.getTime())) {
      return { error: 'Giá trị expectedUpdatedAt không hợp lệ' };
    }
  }
  if (translatedText !== undefined && typeof translatedText !== 'string') {
    return { error: 'Bản dịch phải là chuỗi văn bản' };
  }

  return { translatedText, needsReview, expectedDate };
}

function toEditorPayloadDto({ chapter, segments, summary, qa }) {
  return {
    chapter: {
      id: chapter.id,
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      status: chapter.status,
      wordCount: chapter.wordCount,
      translationStyle: chapter.translationStyle,
      originalContent: chapter.originalContent,
      translatedContent: chapter.translatedContent,
      createdAt: chapter.createdAt,
      updatedAt: chapter.updatedAt,
    },
    novel: {
      id: chapter.novel.id,
      title: chapter.novel.title,
      originalTitle: chapter.novel.originalTitle,
      sourceLanguage: chapter.novel.sourceLanguage,
      targetLanguage: chapter.novel.targetLanguage,
      chapters: (chapter.novel.chapters || []).map(({ segments: chapterSegments, ...item }) => {
        const segSummary = summarizeSegments(chapterSegments || []);
        return {
          ...item,
          totalSegments: segSummary.total,
          completedSegments: segSummary.completed,
          needsReview: segSummary.needsReview,
          progressPercent: segSummary.percent,
        };
      }),
    },
    summary,
    qa: { issues: qa.issues, summary: qa.summary },
    glossary: chapter.novel.glossaryTerms || [],
    segments,
  };
}

module.exports = { parseUpdateSegmentDto, toEditorPayloadDto };

