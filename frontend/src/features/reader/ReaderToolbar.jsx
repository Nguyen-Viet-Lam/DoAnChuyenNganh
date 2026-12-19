import React from 'react';
import { Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import { DEFAULT_READER_PREFERENCES } from '../../utils/readerPreferences';

export default function ReaderToolbar({
  prefs,
  isLight,
  cardTheme,
  surfaceBox,
  mutedText,
  updatePrefs,
  clampFontSize,
  clampLineHeight,
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-xl border p-2 text-xs ${cardTheme}`}
      role="region"
      aria-label="Tùy chỉnh hiển thị đọc"
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Giảm cỡ chữ"
          disabled={prefs.fontSize <= 16}
          onClick={() => updatePrefs((c) => ({ ...c, fontSize: clampFontSize(c.fontSize - 1) }))}
          className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
        >
          A−
        </button>
        <span className={`px-1.5 tabular-nums ${mutedText}`}>{prefs.fontSize}px</span>
        <button
          type="button"
          aria-label="Tăng cỡ chữ"
          disabled={prefs.fontSize >= 24}
          onClick={() => updatePrefs((c) => ({ ...c, fontSize: clampFontSize(c.fontSize + 1) }))}
          className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
        >
          A+
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Giảm khoảng cách dòng"
          disabled={prefs.lineHeight <= 1.6}
          onClick={() => updatePrefs((c) => ({ ...c, lineHeight: clampLineHeight(c.lineHeight - 0.1) }))}
          className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
        >
          D−
        </button>
        <span className={`px-1 tabular-nums ${mutedText}`}>{prefs.lineHeight}</span>
        <button
          type="button"
          aria-label="Tăng khoảng cách dòng"
          disabled={prefs.lineHeight >= 2.2}
          onClick={() => updatePrefs((c) => ({ ...c, lineHeight: clampLineHeight(c.lineHeight + 0.1) }))}
          className={`min-h-9 min-w-9 rounded-lg border px-2 font-semibold disabled:opacity-40 ${surfaceBox}`}
        >
          D+
        </button>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Chủ đề đọc">
        {[
          ['light', 'Chế độ sáng', Sun],
          ['dark', 'Chế độ tối', Moon],
          ['system', 'Theo hệ thống', Monitor],
        ].map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={prefs.theme === value}
            onClick={() => updatePrefs((c) => ({ ...c, theme: value }))}
            className={`flex min-h-9 min-w-9 items-center justify-center rounded-lg border px-2 ${
              prefs.theme === value
                ? (isLight ? 'border-[#285e4c] bg-[#285e4c] text-[#fbf9f5]' : 'border-[#9fc7b8] bg-[#9fc7b8] text-[#18201d]')
                : surfaceBox
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-label="Đặt lại cài đặt đọc mặc định"
        onClick={() => updatePrefs({ ...DEFAULT_READER_PREFERENCES })}
        className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 ${surfaceBox}`}
      >
        <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
      </button>
    </div>
  );
}

