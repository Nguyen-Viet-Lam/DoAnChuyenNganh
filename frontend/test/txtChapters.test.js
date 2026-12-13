import test from 'node:test';
import assert from 'node:assert/strict';
import { splitChaptersFromTxt } from '../src/utils/txtChapters.js';

test('splitChaptersFromTxt splits Vietnamese and Chinese multi-chapter files while preserving single-chapter fallback', () => {
  const multi = [
    'Chương 1: Khởi đầu',
    'Nội dung chương một khá ngắn gọn.',
    '',
    'Chương 2: Biến cố',
    'Nội dung chương hai tiếp nối.',
  ].join('\n');

  const split = splitChaptersFromTxt(multi, 'File gốc');
  assert.equal(split.length, 2);
  assert.equal(split[0].title, 'Chương 1: Khởi đầu');
  assert.equal(split[0].originalContent, 'Nội dung chương một khá ngắn gọn.');
  assert.equal(split[1].title, 'Chương 2: Biến cố');

  const single = splitChaptersFromTxt('Một đoạn văn bình thường không có tiêu đề chương.', 'Chương lẻ');
  assert.equal(single.length, 1);
  assert.equal(single[0].title, 'Chương lẻ');
});

