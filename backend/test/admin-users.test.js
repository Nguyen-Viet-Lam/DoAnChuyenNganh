const test = require('node:test');
const assert = require('node:assert/strict');
const { parseUserListQuery, validateLockChange } = require('../src/utils/adminUsers');

test('parseUserListQuery normalizes pagination and search', () => {
  assert.deepEqual(parseUserListQuery({ page: '-2', limit: '500', q: '  demo  ' }), {
    page: 1,
    limit: 100,
    q: 'demo',
    skip: 0,
  });
  assert.deepEqual(parseUserListQuery({ page: '3', limit: '10' }), {
    page: 3,
    limit: 10,
    q: '',
    skip: 20,
  });
});

test('validateLockChange rejects invalid state and self-locking', () => {
  assert.equal(
    validateLockChange({ actorId: 'admin', targetId: 'user', isLocked: 'yes' }),
    'Trạng thái khóa phải là true hoặc false'
  );
  assert.equal(
    validateLockChange({ actorId: 'admin', targetId: 'admin', isLocked: true }),
    'Quản trị viên không thể tự khóa tài khoản của mình'
  );
  assert.equal(validateLockChange({ actorId: 'admin', targetId: 'user', isLocked: true }), null);
});
