const { parseUserListQuery, validateLockChange } = require('../utils/adminUsers');
const { MODERATION_ACTIONS, MODERATION_TARGET_TYPES } = require('../entities/enums');

function parseAdminUserListQueryDto(query = {}) {
  return parseUserListQuery(query);
}

function validateAdminLockChangeDto({ actorId, targetId, isLocked }) {
  return validateLockChange({ actorId, targetId, isLocked });
}

function normalizeModerationReason(reason, fallback = '') {
  const cleaned = typeof reason === 'string' ? reason.trim() : '';
  return (cleaned || fallback).slice(0, 1000);
}

function validateNovelSuspensionDto({ isSuspended, reason }) {
  if (typeof isSuspended !== 'boolean') {
    return 'Trạng thái đình chỉ (isSuspended) phải là kiểu đúng/sai';
  }
  const cleanedReason = typeof reason === 'string' ? reason.trim() : '';
  if (isSuspended && cleanedReason.length < 5) {
    return 'Vui lòng nhập lý do đình chỉ tác phẩm tối thiểu 5 ký tự';
  }
  if (cleanedReason.length > 1000) {
    return 'Lý do kiểm duyệt không được vượt quá 1000 ký tự';
  }
  return null;
}

function parseModerationLogQueryDto(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 20));
  const targetType = Object.values(MODERATION_TARGET_TYPES).includes(query.targetType)
    ? query.targetType
    : undefined;
  const action = Object.values(MODERATION_ACTIONS).includes(query.action)
    ? query.action
    : undefined;
  const q = typeof query.q === 'string' ? query.q.trim() : '';

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    targetType,
    action,
    q,
  };
}

function toAdminUserDto(user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    isLocked: user.isLocked,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    _count: user._count,
  };
}

function toModerationLogDto(log) {
  return {
    id: log.id,
    targetType: log.targetType,
    action: log.action,
    targetUserId: log.targetUserId,
    targetNovelId: log.targetNovelId,
    targetLabel: log.targetLabel,
    reason: log.reason,
    notifiedEmail: log.notifiedEmail,
    emailDelivered: log.emailDelivered,
    createdAt: log.createdAt,
    admin: log.admin
      ? {
          id: log.admin.id,
          displayName: log.admin.displayName,
          email: log.admin.email,
        }
      : null,
  };
}

module.exports = {
  normalizeModerationReason,
  parseAdminUserListQueryDto,
  parseModerationLogQueryDto,
  toAdminUserDto,
  toModerationLogDto,
  validateAdminLockChangeDto,
  validateNovelSuspensionDto,
};
