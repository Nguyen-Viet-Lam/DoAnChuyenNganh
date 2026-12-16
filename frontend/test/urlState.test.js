import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAppUrl } from '../src/utils/urlState.js';

test('parseAppUrl resolves editor, reader, standalone reader, scoped chapter and unknown views', () => {
  const editorState = parseAppUrl('?view=editor&chapter=1');
  assert.equal(editorState.view, 'editor');
  assert.equal(editorState.chapterId, '1');
  assert.equal(editorState.standaloneReader, false);

  const readerState = parseAppUrl('?view=reader&chapter=2');
  assert.equal(readerState.view, 'reader');
  assert.equal(readerState.chapterId, '2');
  assert.equal(readerState.standaloneReader, false);

  const standaloneState = parseAppUrl('?reader=1&chapter=3');
  assert.equal(standaloneState.view, 'reader');
  assert.equal(standaloneState.chapterId, '3');
  assert.equal(standaloneState.standaloneReader, true);

  const dashboardState = parseAppUrl('?view=dashboard&chapter=4');
  assert.equal(dashboardState.view, 'dashboard');
  assert.equal(dashboardState.chapterId, null);

  const unknownState = parseAppUrl('?view=unknown');
  assert.equal(unknownState.view, 'library');
  assert.equal(unknownState.chapterId, null);
});

