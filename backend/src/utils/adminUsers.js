function parseUserListQuery(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit, 10) || 20));
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  return { page, limit, q, skip: (page - 1) * limit, ...(query.kind === 'authors' ? { kind: 'authors' } : {}) };
}

function validateLockChange({ actorId, targetId, isLocked }) {
  if (typeof isLocked !== 'boolean') return 'Trạng thái khóa phải là true hoặc false';
  if (actorId === targetId && isLocked) return 'Quản trị viên không thể tự khóa tài khoản của mình';
  return null;
}

module.exports = { parseUserListQuery, validateLockChange };
