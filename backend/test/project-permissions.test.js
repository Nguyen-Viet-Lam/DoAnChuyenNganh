const test = require('node:test');
const assert = require('node:assert/strict');
const { roleFromNovel, canViewNovel, canEditNovel } = require('../src/utils/permissions');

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
