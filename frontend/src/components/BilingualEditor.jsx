import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, BookOpenText, Columns2, FileText, Filter, Layers, LoaderCircle } from 'lucide-react';
import { editorApi, translationApi } from '../services/api';
import EditorHeader from './EditorHeader';
import GlossarySidebar from './GlossarySidebar';
import QaPanel from './QaPanel';
import SegmentRow from './SegmentRow';
import ChapterSidebar from './ChapterSidebar';
import './editor-workspace.css';

const EMPTY_DATA = {
  chapter: null,
  novel: null,
  summary: { total: 0, completed: 0, needsReview: 0, failed: 0, percent: 0 },
  glossary: [],
  segments: [],
  qa: { issues: [], summary: { total: 0, errors: 0, warnings: 0, ignored: 0 } },
};

const SUPPORTED_TRANSLATION_STYLES = ['modern', 'natural', 'ancient', 'wuxia', 'xianxia'];

export default function BilingualEditor({ chapterId, onOpenChapter, onBack }) {
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveStatus, setSaveStatus] = useState('saved');
  const [showGlossary, setShowGlossary] = useState(false);
  const [showQa, setShowQa] = useState(true);
  const [onlyReview, setOnlyReview] = useState(false);
  const [viewMode, setViewMode] = useState('bilingual');
  const [retranslatingId, setRetranslatingId] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [qaRunning, setQaRunning] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [highlightedId, setHighlightedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [styles, setStyles] = useState(SUPPORTED_TRANSLATION_STYLES);
  const [translationStyle, setTranslationStyle] = useState('natural');
  const [translationMode, setTranslationMode] = useState('gemini');
  const [qualityProfile, setQualityProfile] = useState('balanced');
  const [capabilities, setCapabilities] = useState({
    modes: ['gemini', 'hybrid', 'local'],
    localAi: { configured: false, online: false, ready: false, reason: 'Chưa cấu hình Local AI' },
  });
  const [usage, setUsage] = useState(null);
  const saveQueues = useRef({});
  const segmentVersionsRef = useRef({});
  const pollTimerRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3500);
  };

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadEditor = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await editorApi.getChapterEditor(chapterId);
      const loaded = response.data.data;
      setData(loaded);
      segmentVersionsRef.current = Object.fromEntries(
        (loaded.segments || []).map((segment) => [segment.id, segment.updatedAt])
      );
      setIsTranslating(loaded.chapter?.status === 'TRANSLATING');
      const storedStyle = loaded.chapter?.translationStyle;
      setTranslationStyle(SUPPORTED_TRANSLATION_STYLES.includes(storedStyle) ? storedStyle : 'natural');
      const [stylesResult, usageResult, capabilitiesResult] = await Promise.allSettled([
        translationApi.getStyles(),
        translationApi.getUsage(),
        translationApi.getCapabilities(),
      ]);
      if (stylesResult.status === 'fulfilled') setStyles(stylesResult.value.data.data || []);
      if (usageResult.status === 'fulfilled') setUsage(usageResult.value.data.data || null);
      if (capabilitiesResult.status === 'fulfilled' && capabilitiesResult.value.data?.data) {
        setCapabilities(capabilitiesResult.value.data.data);
      }
    } catch (error) {
      setLoadError(error.response?.data?.message || 'Không thể tải dữ liệu trình biên tập');
    } finally {
      setLoading(false);
    }
  }, [chapterId]);

  useEffect(() => {
    // Loading remote chapter data is the synchronization performed by this effect.
    // oxlint-disable-next-line react/set-state-in-effect
    loadEditor();
    return () => stopPolling();
  }, [loadEditor, stopPolling]);

  useEffect(() => {
    if (!isTranslating) {
      stopPolling();
      return undefined;
    }
    stopPolling();
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const res = await editorApi.getChapterSegments(chapterId);
        const { chapterStatus, progress, data: freshSegments } = res.data;
        setData((previous) => ({
          ...previous,
          chapter: previous.chapter ? { ...previous.chapter, status: chapterStatus } : previous.chapter,
          summary: progress || previous.summary,
          segments: freshSegments || previous.segments,
        }));
        if (freshSegments) {
          segmentVersionsRef.current = Object.fromEntries(freshSegments.map((segment) => [segment.id, segment.updatedAt]));
        }
        if (chapterStatus !== 'TRANSLATING') {
          stopPolling();
          setIsTranslating(false);
          await loadEditor();
          showToast(
            progress?.failed > 0
              ? `Dịch dừng lại với ${progress.failed} đoạn lỗi. Bấm Dịch tiếp để thử lại.`
              : 'Dịch chương hoàn tất'
          );
        }
      } catch {
        // Keep polling across transient hiccups; fatal states stop via chapterStatus
      }
    }, 2500);
    return () => stopPolling();
  }, [isTranslating, chapterId, loadEditor, stopPolling]);

  const updateQa = (response) => {
    const payload = response?.data;
    if (payload?.data && Array.isArray(payload.data)) {
      setData((previous) => ({ ...previous, qa: { issues: payload.data, summary: payload.summary } }));
    } else if (payload?.qa) {
      setData((previous) => ({ ...previous, qa: payload.qa }));
    }
  };

  const handleTextChange = (segmentId, newText) => {
    const completed = Boolean(newText.trim());
    setSaveStatus('saving');
    setData((previous) => {
      const segments = previous.segments.map((segment) => (
        segment.id === segmentId
          ? { ...segment, translatedText: newText, status: completed ? 'COMPLETED' : 'PENDING' }
          : segment
      ));
      const completedCount = segments.filter((segment) => segment.status === 'COMPLETED').length;
      return {
        ...previous,
        segments,
        summary: {
          ...previous.summary,
          completed: completedCount,
          percent: segments.length ? Math.round((completedCount / segments.length) * 100) : 0,
        },
      };
    });

    const previousSave = saveQueues.current[segmentId] || Promise.resolve();
    const currentSave = previousSave
      .catch(() => undefined)
      .then(() => editorApi.updateSegment(segmentId, {
        translatedText: newText,
        expectedUpdatedAt: segmentVersionsRef.current[segmentId],
      }))
      .then((response) => {
        if (response.data?.data?.updatedAt) {
          segmentVersionsRef.current[segmentId] = response.data.data.updatedAt;
        }
        setData((previous) => ({
          ...previous,
          chapter: response.data.chapter ? { ...previous.chapter, ...response.data.chapter } : previous.chapter,
          summary: response.data.summary || previous.summary,
          qa: response.data.qa || previous.qa,
        }));
        setSaveStatus('saved');
        return response;
      })
      .catch((error) => {
        if (error.response?.status === 409 && error.response?.data?.code === 'SEGMENT_CONFLICT' && error.response?.data?.data) {
          const latest = error.response.data.data;
          segmentVersionsRef.current[segmentId] = latest.updatedAt;
          setData((previous) => ({
            ...previous,
            segments: previous.segments.map((segment) => (segment.id === segmentId ? latest : segment)),
          }));
          setSaveStatus('saved');
          showToast(error.response.data.message, 'error');
          return null;
        }
        setSaveStatus('error');
        showToast(error.response?.data?.message || 'Không thể lưu bản dịch', 'error');
        throw error;
      });
    saveQueues.current[segmentId] = currentSave;
    return currentSave;
  };

  const handleToggleReview = async (segmentId) => {
    const original = data.segments.find((segment) => segment.id === segmentId);
    if (!original) return;
    const applyValue = (needsReview) => setData((previous) => {
      const segments = previous.segments.map((segment) => (
        segment.id === segmentId ? { ...segment, needsReview } : segment
      ));
      return {
        ...previous,
        segments,
        summary: { ...previous.summary, needsReview: segments.filter((segment) => segment.needsReview).length },
      };
    });

    applyValue(!original.needsReview);
    try {
      const response = await editorApi.toggleReview(segmentId);
      applyValue(response.data.data.needsReview);
    } catch (error) {
      applyValue(original.needsReview);
      showToast(error.response?.data?.message || 'Không thể cập nhật trạng thái xem lại', 'error');
    }
  };

  const runQa = async (quiet = false) => {
    setQaRunning(true);
    try {
      const response = await editorApi.runQa(chapterId);
      updateQa(response);
      if (!quiet) showToast('Đã kiểm tra chất lượng toàn chương');
      return response.data.summary;
    } catch (error) {
      showToast(error.response?.data?.message || 'Không thể chạy kiểm tra QA', 'error');
      return null;
    } finally {
      setQaRunning(false);
    }
  };

  const handleRetranslate = async (segmentId) => {
    setRetranslatingId(segmentId);
    try {
      const response = await editorApi.retranslateSegment(segmentId, translationStyle);
      if (response.data?.data?.updatedAt) {
        segmentVersionsRef.current[segmentId] = response.data.data.updatedAt;
      }
      setData((previous) => ({
        ...previous,
        segments: previous.segments.map((segment) => segment.id === segmentId ? response.data.data : segment),
      }));
      await runQa(true);
      const usageResponse = await translationApi.getUsage();
      setUsage(usageResponse.data.data);
      showToast('Đã dịch lại đoạn bằng Gemini');
    } catch (error) {
      showToast(error.response?.data?.message || 'Không thể dịch lại đoạn', 'error');
    } finally {
      setRetranslatingId(null);
    }
  };

  const handleQaAction = async (issueId, action) => {
    try {
      const response = action === 'ignore'
        ? await editorApi.ignoreQaIssue(issueId)
        : await editorApi.restoreQaIssue(issueId);
      const changed = response.data.data;
      setData((previous) => {
        const issues = previous.qa.issues.map((issue) => issue.id === issueId ? { ...issue, ...changed } : issue);
        return {
          ...previous,
          qa: {
            issues,
            summary: {
              total: issues.length,
              errors: issues.filter((issue) => issue.severity === 'ERROR' && !issue.ignored).length,
              warnings: issues.filter((issue) => issue.severity === 'WARNING' && !issue.ignored).length,
              ignored: issues.filter((issue) => issue.ignored).length,
            },
          },
        };
      });
    } catch (error) {
      showToast(error.response?.data?.message || 'Không thể cập nhật cảnh báo', 'error');
    }
  };

  const jumpToIssue = (issue) => {
    setOnlyReview(false);
    setHighlightedId(issue.segmentId);
    window.setTimeout(() => {
      const element = document.getElementById(`segment-${issue.segmentId}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element?.querySelector('textarea')?.focus({ preventScroll: true });
      window.setTimeout(() => setHighlightedId(null), 1800);
    }, 50);
  };

  const handleCompleteReview = async () => {
    const saveResults = await Promise.allSettled(Object.values(saveQueues.current));
    if (saveResults.some((result) => result.status === 'rejected')) {
      showToast('Còn thay đổi chưa lưu được. Hãy thử lại trước khi duyệt chương.', 'error');
      return;
    }
    const qaSummary = await runQa(true);
    if (!qaSummary) return;
    if (qaSummary.errors > 0) {
      setShowQa(true);
      setShowGlossary(false);
      showToast(`Còn ${qaSummary.errors} lỗi QA bắt buộc phải sửa`, 'error');
      return;
    }
    if (data.summary?.needsReview > 0 && !window.confirm(`Còn ${data.summary.needsReview} đoạn được đánh dấu cần xem lại. Vẫn hoàn tất duyệt?`)) return;

    setIsCompleting(true);
    try {
      const response = await editorApi.completeReview(chapterId, true);
      setData((previous) => ({ ...previous, chapter: { ...previous.chapter, ...response.data.data } }));
      showToast('Đã hoàn tất duyệt chương');
    } catch (error) {
      showToast(error.response?.data?.message || 'Không thể hoàn tất duyệt chương', 'error');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleTranslateChapter = async () => {
    setIsTranslating(true);
    try {
      const response = await editorApi.translateChapter(chapterId, translationStyle, false, translationMode, qualityProfile, true);
      showToast(response.data.message || 'Đã bắt đầu dịch chương');
      if (!response.data?.async) {
        setIsTranslating(false);
        await loadEditor();
      }
    } catch (error) {
      setIsTranslating(false);
      showToast(error.response?.data?.message || 'Không thể dịch chương bằng AI', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center gap-3 text-sm text-[#aeb9b3]">
        <LoaderCircle className="w-5 h-5 animate-spin text-[#9fc7b8]" /> Đang tải trình biên tập...
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-[#3a4943] bg-[#212b27] p-8 text-center">
          <AlertCircle className="w-9 h-9 text-rose-600 mx-auto" />
          <h1 className="text-xl font-medium text-[#e3e2da] mt-4">Không mở được chương</h1>
          <p className="text-sm text-[#aeb9b3] mt-2">{loadError}</p>
          <button type="button" onClick={onBack} className="mt-6 min-h-11 px-5 rounded-xl bg-[#9fc7b8] text-[#18201d] text-sm font-semibold">
            Trở lại thư viện
          </button>
        </div>
      </div>
    );
  }

  const displayedSegments = onlyReview ? data.segments.filter((segment) => segment.needsReview) : data.segments;
  const readOnly = data.chapter?.status === 'PUBLISHED';
  const issuesBySegment = (data.qa?.issues || []).reduce((result, issue) => {
    if (!result[issue.segmentId]) result[issue.segmentId] = [];
    result[issue.segmentId].push(issue);
    return result;
  }, {});
  const translatedWordCount = data.segments.reduce((total, segment) => (
    total + (segment.translatedText || '').trim().split(/\s+/).filter(Boolean).length
  ), 0);

  return (
    <div className="editor-workspace min-h-screen flex flex-col">
      {toast && (
        <div role="status" className={`fixed bottom-5 right-5 z-[70] max-w-sm px-4 py-3 rounded-xl border shadow-2xl text-sm font-medium ${toast.type === 'error' ? 'border-rose-500/40 bg-[#3a2226] text-rose-200' : 'border-[#9fc7b8]/35 bg-[#212b27] text-[#e3e2da]'}`}>
          {toast.message}
        </div>
      )}

      <EditorHeader
        chapter={data.chapter}
        novel={data.novel}
        summary={data.summary}
        qaSummary={data.qa?.summary}
        saveStatus={saveStatus}
        showGlossary={showGlossary}
        setShowGlossary={(value) => { setShowGlossary(value); if (value) setShowQa(false); }}
        showQa={showQa}
        setShowQa={(value) => { setShowQa(value); if (value) setShowGlossary(false); }}
        onCompleteReview={handleCompleteReview}
        isCompleting={isCompleting}
        onTranslateChapter={handleTranslateChapter}
        isTranslating={isTranslating}
        styles={styles}
        translationStyle={translationStyle}
        onTranslationStyleChange={setTranslationStyle}
        translationMode={translationMode}
        onTranslationModeChange={setTranslationMode}
        qualityProfile={qualityProfile}
        onQualityProfileChange={setQualityProfile}
        capabilities={capabilities}
        usage={usage}
        readOnly={readOnly}
        onBack={onBack}
      />

      {readOnly && (
        <div role="status" className="border-b border-amber-500/35 bg-[#3a3020] px-5 py-3 text-center text-sm text-amber-100">
          Chương đang được xuất bản và chỉ có thể đọc. Hãy gỡ xuất bản trong Thư viện trước khi chỉnh sửa hoặc dịch lại.
        </div>
      )}

      <div className="editor-shell flex-1 flex w-full flex-col xl:flex-row">
        <ChapterSidebar novel={data.novel} activeChapterId={chapterId} onOpenChapter={onOpenChapter} />
        <main className="editor-canvas min-w-0 flex-1">
          <div className="editor-canvas-toolbar flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <label className="xl:hidden">
                <span className="sr-only">Chuyển chương</span>
                <select value={chapterId} onChange={(event) => onOpenChapter(event.target.value)} className="editor-select min-h-10 max-w-[230px] px-3 text-xs font-medium">
                  {(data.novel?.chapters || []).map((chapter) => <option key={chapter.id} value={chapter.id}>Chương {chapter.chapterNumber}: {chapter.title}</option>)}
                </select>
              </label>
              <div className="editor-view-tabs" role="tablist" aria-label="Chế độ hiển thị chương">
                {[
                  ['bilingual', Columns2, 'Song ngữ'],
                  ['translation', BookOpenText, 'Bản dịch'],
                  ['source', FileText, 'Bản gốc'],
                ].map(([mode, Icon, label]) => (
                  <button key={mode} type="button" role="tab" aria-selected={viewMode === mode} onClick={() => setViewMode(mode)} className={viewMode === mode ? 'is-active' : ''}>
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="editor-segment-count"><Layers className="h-3.5 w-3.5" /> {displayedSegments.length}/{data.segments.length} đoạn · {translatedWordCount} từ</span>
              {viewMode === 'bilingual' && <button type="button" onClick={() => setOnlyReview((value) => !value)} className={`editor-filter-button ${onlyReview ? 'is-active' : ''}`}>
                <Filter className="w-3.5 h-3.5" />
                {onlyReview ? 'Hiện tất cả' : 'Cần xem lại'}
              </button>}
            </div>
          </div>

          <div className="editor-document-scroll">
          {displayedSegments.length === 0 ? (
            <div className="editor-empty-state p-12 text-center">
              <p className="text-base font-medium">
                {data.segments.length === 0 ? 'Chương chưa được chia đoạn' : 'Không có đoạn phù hợp với bộ lọc hiện tại.'}
              </p>
              {data.segments.length === 0 && (
                <>
                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                    Bắt đầu dịch để hệ thống chia nội dung gốc thành các đoạn, lưu từng kết quả và áp dụng bảng thuật ngữ.
                  </p>
                  <button
                    type="button"
                    disabled={isTranslating || readOnly}
                    onClick={handleTranslateChapter}
                    className="editor-primary-button mt-5 min-h-11 px-5 text-sm font-semibold disabled:opacity-60"
                  >
                    {isTranslating ? 'Đang dịch chương...' : 'Bắt đầu dịch bằng AI'}
                  </button>
                </>
              )}
            </div>
          ) : viewMode === 'bilingual' ? (
            <div className="editor-segment-list">
              {displayedSegments.map((segment) => (
                <SegmentRow
                  key={segment.id}
                  segment={segment}
                  issues={issuesBySegment[segment.id] || []}
                  highlighted={highlightedId === segment.id}
                  sourceLang={data.novel?.sourceLanguage}
                  targetLang={data.novel?.targetLanguage}
                  onTextChange={handleTextChange}
                  onToggleReview={handleToggleReview}
                  onRetranslate={handleRetranslate}
                  isRetranslating={retranslatingId === segment.id}
                  readOnly={readOnly}
                />
              ))}
            </div>
          ) : (
            <article className="editor-reading-page">
              <p className="editor-reading-kicker">{data.novel?.title}</p>
              <h1>Chương {data.chapter?.chapterNumber}: {data.chapter?.title}</h1>
              <div className="editor-reading-rule" />
              {data.segments.map((segment) => (
                <p key={segment.id}>{viewMode === 'translation' ? (segment.translatedText || 'Đoạn này chưa có bản dịch.') : segment.originalText}</p>
              ))}
            </article>
          )}
          </div>
        </main>

        {showQa && (
          <QaPanel
            qa={data.qa}
            running={qaRunning}
            onRun={() => runQa(false)}
            onJump={jumpToIssue}
            onIgnore={(id) => handleQaAction(id, 'ignore')}
            onRestore={(id) => handleQaAction(id, 'restore')}
            onClose={() => setShowQa(false)}
          />
        )}
        {showGlossary && (
          <GlossarySidebar
            glossary={data.glossary}
            novelId={data.novel?.id}
            onChanged={loadEditor}
            onNotify={showToast}
            onClose={() => setShowGlossary(false)}
          />
        )}
      </div>
    </div>
  );
}
