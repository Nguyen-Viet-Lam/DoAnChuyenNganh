const CHAPTER_HEADING_PATTERN = /^\s*((?:Chương|Hồi|Quyển|Chapter|Ch\.?)\s+\d+[^\r\n]{0,120}|第[零一二三四五六七八九十百千万0-9]+[章节回][^\r\n]{0,120})\s*$/imu;
const CHAPTER_HEADING_GLOBAL = /^\s*((?:Chương|Hồi|Quyển|Chapter|Ch\.?)\s+\d+[^\r\n]{0,120}|第[零一二三四五六七八九十百千万0-9]+[章节回][^\r\n]{0,120})\s*$/gimu;

export function splitChaptersFromTxt(rawContent, fallbackTitle = 'Chương mới') {
  const text = String(rawContent || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];
  if (!CHAPTER_HEADING_PATTERN.test(text)) {
    return [{ title: fallbackTitle, originalContent: text }];
  }

  const matches = [...text.matchAll(CHAPTER_HEADING_GLOBAL)];
  if (matches.length < 2) {
    return [{ title: matches[0]?.[1]?.trim() || fallbackTitle, originalContent: text }];
  }

  const chapters = [];
  for (let i = 0; i < matches.length; i += 1) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const header = matches[i][1].trim();
    const block = text.slice(start + matches[i][0].length, end).trim();
    const content = block || header;
    chapters.push({ title: header.slice(0, 200), originalContent: content });
  }
  return chapters;
}

