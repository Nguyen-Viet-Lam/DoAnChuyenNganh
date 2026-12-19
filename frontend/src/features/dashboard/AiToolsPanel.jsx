import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Cpu, Database, Download, LoaderCircle, Sparkles, Wifi, AlertCircle } from 'lucide-react';
import { aiApi } from '../../api/ai.api';
import { UI_INPUT_CLASS } from '../../config/constants';

export default function AiToolsPanel() {
  const [localStatus, setLocalStatus] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [geminiState, setGeminiState] = useState(null);
  const [checkingGemini, setCheckingGemini] = useState(false);
  const [downloadingSplit, setDownloadingSplit] = useState('');
  const [quickForm, setQuickForm] = useState({ sourceLang: 'zh', targetLang: 'vi', text: '' });
  const [quickResult, setQuickResult] = useState('');
  const [quickError, setQuickError] = useState('');
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([aiApi.getLocalStatus(), aiApi.getDatasetSummary()])
      .then(([localRes, datasetRes]) => {
        if (!active) return;
        if (localRes.status === 'fulfilled') setLocalStatus(localRes.value.data?.data || null);
        if (datasetRes.status === 'fulfilled') setDataset(datasetRes.value.data?.data || null);
      });
    return () => { active = false; };
  }, []);

  const handleTestGemini = async () => {
    setCheckingGemini(true);
    setGeminiState(null);
    try {
      const response = await aiApi.testConnection();
      setGeminiState({ ok: true, message: response.data?.message || 'Kết nối Gemini API thành công' });
    } catch (error) {
      setGeminiState({ ok: false, message: error.response?.data?.message || 'Không kết nối được Gemini API' });
    } finally {
      setCheckingGemini(false);
    }
  };

  const handleDownloadSplit = async (split) => {
    setDownloadingSplit(split);
    try {
      const response = await aiApi.downloadDatasetSplit(split);
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/x-ndjson' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `novelverse-${split}.jsonl`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloadingSplit('');
    }
  };

  const handleQuickTranslate = async (event) => {
    event.preventDefault();
    if (!quickForm.text.trim()) return;
    setTranslating(true);
    setQuickError('');
    setQuickResult('');
    try {
      const response = await aiApi.quickTranslate(quickForm);
      setQuickResult(response.data?.translated || '');
    } catch (error) {
      setQuickError(error.response?.data?.message || 'Không thể dịch nhanh lúc này');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <section className="mt-10 border-t border-[#3a4943] pt-10" aria-labelledby="ai-tools-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#9fc7b8]">AI Studio &amp; Huấn luyện</p>
          <h2 id="ai-tools-heading" className="mt-1 text-2xl font-medium">Công cụ AI &amp; Export Dataset</h2>
        </div>
        <button
          type="button"
          onClick={handleTestGemini}
          disabled={checkingGemini}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#3a4943] bg-[#212b27] px-4 text-xs font-medium text-[#e3e2da] hover:border-[#9fc7b8]/50 disabled:opacity-60"
        >
          {checkingGemini ? <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#9fc7b8]" /> : <Wifi className="h-3.5 w-3.5 text-[#9fc7b8]" />}
          <span>Kiểm tra Gemini API</span>
        </button>
      </div>

      {geminiState && (
        <p
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            geminiState.ok ? 'border-emerald-500/35 bg-[#1f352d] text-emerald-200' : 'border-rose-500/35 bg-[#3a2226] text-rose-200'
          }`}
        >
          {geminiState.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{geminiState.message}</span>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="nv-glass-panel rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-[#9fc7b8]">Dữ liệu huấn luyện sạch (REVIEWED / PUBLISHED)</p>
              <h3 className="mt-1 text-lg font-medium text-[#e3e2da]">Xuất Dataset JSONL</h3>
            </div>
            <Database className="h-5 w-5 text-[#9fc7b8]" />
          </div>

          {dataset ? (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3">
                  <strong className="block text-lg font-medium text-[#e3e2da]">{dataset.counts?.train || 0}</strong>
                  <span className="text-[11px] text-[#aeb9b3]">Train</span>
                </div>
                <div className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3">
                  <strong className="block text-lg font-medium text-[#e3e2da]">{dataset.counts?.validation || 0}</strong>
                  <span className="text-[11px] text-[#aeb9b3]">Validation</span>
                </div>
                <div className="rounded-xl border border-[#3a4943] bg-[#18201d] p-3">
                  <strong className="block text-lg font-medium text-[#e3e2da]">{dataset.counts?.test || 0}</strong>
                  <span className="text-[11px] text-[#aeb9b3]">Test</span>
                </div>
              </div>
              <p className="mt-3 text-xs text-[#aeb9b3]">
                Tổng mẫu sạch: <strong className="text-[#e3e2da]">{dataset.total}</strong> / {dataset.minimumRequired} tối thiểu · Trạng thái:{' '}
                <span className="font-medium text-[#9fc7b8]">{dataset.status}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['train', 'validation', 'test'].map((split) => (
                  <button
                    key={split}
                    type="button"
                    disabled={Boolean(downloadingSplit)}
                    onClick={() => handleDownloadSplit(split)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#3a4943] bg-[#18201d] px-3 text-xs font-medium text-[#e3e2da] hover:border-[#9fc7b8]/50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9fc7b8]" />
                    <span>{downloadingSplit === split ? 'Đang tải...' : `Tải ${split}.jsonl`}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-4 text-xs text-[#aeb9b3]">Đang tải thống kê dataset...</p>
          )}

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#3a4943] bg-[#18201d] px-3.5 py-2.5 text-xs">
            <Cpu className="h-4 w-4 shrink-0 text-[#9fc7b8]" />
            <span className="text-[#aeb9b3]">
              Local AI Worker:{' '}
              <strong className="text-[#e3e2da]">
                {localStatus ? (localStatus.ready ? 'Sẵn sàng' : (localStatus.reason || localStatus.message || 'Chưa nạp checkpoint')) : 'Đang kiểm tra'}
              </strong>
            </span>
          </div>
        </article>

        <article className="nv-glass-panel rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-[#9fc7b8]">Thử nhanh Gemini API</p>
              <h3 className="mt-1 text-lg font-medium text-[#e3e2da]">Dịch nhanh đoạn ngắn</h3>
            </div>
            <Bot className="h-5 w-5 text-[#9fc7b8]" />
          </div>

          <form onSubmit={handleQuickTranslate} className="mt-4 space-y-3">
            <div className="flex items-center gap-2">
              <select
                aria-label="Ngôn ngữ nguồn dịch nhanh"
                className={UI_INPUT_CLASS}
                value={quickForm.sourceLang}
                onChange={(e) => setQuickForm((prev) => ({ ...prev, sourceLang: e.target.value }))}
              >
                <option value="zh">Tiếng Trung → Tiếng Việt</option>
                <option value="en">Tiếng Anh → Tiếng Việt</option>
              </select>
              <button
                type="submit"
                disabled={translating || !quickForm.text.trim()}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#9fc7b8] px-4 text-xs font-semibold text-[#18201d] hover:bg-[#b8dacd] disabled:opacity-50"
              >
                {translating ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{translating ? 'Đang dịch...' : 'Dịch thử'}</span>
              </button>
            </div>
            <textarea
              className={`${UI_INPUT_CLASS} min-h-24 py-2.5`}
              value={quickForm.text}
              onChange={(e) => setQuickForm((prev) => ({ ...prev, text: e.target.value }))}
              placeholder="Nhập một câu tiếng Trung hoặc tiếng Anh để kiểm tra chất lượng dịch nhanh..."
            />
          </form>

          {quickError && <p className="mt-3 text-xs text-rose-300">{quickError}</p>}
          {quickResult && (
            <div className="mt-3 rounded-xl border border-[#9fc7b8]/30 bg-[#18201d] p-3 text-sm leading-6 text-[#e3e2da]">
              {quickResult}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

