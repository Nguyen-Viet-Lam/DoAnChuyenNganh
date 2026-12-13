const test = require('node:test');
const assert = require('node:assert/strict');
const { roleFromNovel, canViewNovel, canEditNovel } = require('../src/utils/permissions');
const { formatProjectListItem } = require('../src/utils/projectSummary');

const owner = { sub: 'owner', role: 'USER' };
const editor = { sub: 'editor', role: 'USER' };
const outsider = { sub: 'outsider', role: 'USER' };
const novel = { uploaderId: 'owner', visibility: 'TEAM', members: [{ userId: 'editor', role: 'EDITOR' }] };

test('owner and member roles are resolved', () => {
  assert.equal(roleFromNovel(novel, owner), 'OWNER');
  assert.equal(roleFromNovel(novel, editor), 'EDITOR');
  assert.equal(canEditNovel(novel, editor), true);
});

test('outsider only sees public project and cannot edit it', () => {
  assert.equal(canViewNovel(novel, outsider), false);
  assert.equal(canViewNovel({ ...novel, visibility: 'PUBLIC' }, outsider), true);
  assert.equal(canEditNovel({ ...novel, visibility: 'PUBLIC' }, outsider), false);
});

test('formatProjectListItem hides unpublished chapters and QA stats from non-members', () => {
  const project = {
    id: 'proj-1',
    title: 'Công khai',
    author: 'Tác giả',
    description: 'Mô tả',
    coverUrl: '/demo-covers/1.svg',
    status: 'ONGOING',
    visibility: 'PUBLIC',
    sourceLanguage: 'zh',
    targetLanguage: 'vi',
    updatedAt: new Date('2026-12-13'),
    uploaderId: 'owner',
    uploader: { id: 'owner', displayName: 'Owner' },
    genres: [],
    members: [{ userId: 'editor', role: 'EDITOR' }],
    _count: { chapters: 3, members: 1, glossaryTerms: 12 },
    chapters: [
      { status: 'PUBLISHED', segments: [{ status: 'COMPLETED' }], qaIssues: [] },
      { status: 'DRAFT', segments: [{ status: 'PENDING' }], qaIssues: [{ id: 'qa-1' }] },
      { status: 'FAILED', segments: [{ status: 'FAILED' }], qaIssues: [{ id: 'qa-2' }] },
    ],
  };

  const publicView = formatProjectListItem(project, outsider);
  assert.equal(publicView.accessRole, 'PUBLIC');
  assert.equal(publicView.totalChapters, 1);
  assert.deepEqual(publicView.chapterStatuses, { PUBLISHED: 1 });
  assert.equal(publicView.openQaIssues, 0);
  assert.equal(publicView.totalGlossaryTerms, 0);
  assert.equal(publicView.progressPercent, 100);

  const memberView = formatProjectListItem(project, editor);
  assert.equal(memberView.accessRole, 'EDITOR');
  assert.equal(memberView.totalChapters, 3);
  assert.equal(memberView.openQaIssues, 2);
  assert.equal(memberView.totalGlossaryTerms, 12);
  assert.equal(memberView.progressPercent, 33);
});
