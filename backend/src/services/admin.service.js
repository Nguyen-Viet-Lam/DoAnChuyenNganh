const {
  normalizeModerationReason,
  toAdminUserDto,
  toModerationLogDto,
} = require('../dto/admin.dto');
const userRepository = require('../repositories/user.repository');
const moderationRepository = require('../repositories/moderation.repository');
const { sendAdminNoticeEmail } = require('./emailService');
const { createHttpError } = require('../utils/appError');

async function listUsers({ page, limit, q, skip, kind }) {
  const where = q
    ? {
        OR: [
          { email: { contains: q, mode: 'insensitive' } },
          { displayName: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  if (kind === 'authors') {
    where.role = 'USER';
    where.novels = { some: {} };
  }
  const [total, users] = await userRepository.findAdminUsersPaged({ where, skip, take: limit });
  return {
    data: users.map((user) => {
      const dto = toAdminUserDto(user);
      return { ...dto, totalNovels: user._count.novels, _count: undefined };
    }),
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

async function updateUserLock({ actorId, targetId, isLocked, reason, notifyEmail = true }) {
  const target = await userRepository.findUserLockTargetById(targetId);
  if (!target) {
    throw createHttpError(404, 'Không tìm thấy người dùng');
  }

  const action = isLocked ? 'LOCK_USER' : 'UNLOCK_USER';
  const finalReason = normalizeModerationReason(
    reason,
    isLocked
      ? 'Tài khoản bị tạm khóa bởi quản trị viên.'
      : 'Tài khoản đã được quản trị viên mở khóa.'
  );

  const updated = await userRepository.updateUserLockStatus(target.id, isLocked);

  let emailResult = { delivered: false, deliveryMode: 'skipped' };
  if (notifyEmail && target.email) {
    emailResult = await sendAdminNoticeEmail({
      to: target.email,
      displayName: target.displayName,
      action,
      targetLabel: `${target.displayName} (${target.email})`,
      reason: finalReason,
    });
  }

  const log = await moderationRepository.createModerationLog({
    adminId: actorId,
    targetType: 'USER',
    action,
    targetUserId: target.id,
    targetLabel: `${target.displayName} (${target.email})`,
    reason: finalReason,
    notifiedEmail: notifyEmail ? target.email : null,
    emailDelivered: Boolean(emailResult.delivered),
  });

  return {
    message: updated.isLocked ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản',
    data: updated,
    moderationLog: toModerationLogDto(log),
    notification: emailResult,
  };
}

async function updateNovelSuspension({
  actorId,
  novelId,
  isSuspended,
  reason,
  notifyEmail = true,
}) {
  const novel = await moderationRepository.findNovelModerationTargetById(novelId);
  if (!novel) {
    throw createHttpError(404, 'Không tìm thấy tác phẩm');
  }

  const action = isSuspended ? 'SUSPEND_NOVEL' : 'RESTORE_NOVEL';
  const finalReason = normalizeModerationReason(
    reason,
    isSuspended
      ? 'Tác phẩm bị tạm đình chỉ hiển thị để kiểm duyệt nội dung.'
      : 'Tác phẩm đã được quản trị viên khôi phục hiển thị.'
  );

  const updated = await moderationRepository.updateNovelSuspension(novel.id, {
    isSuspended,
    suspendedReason: isSuspended ? finalReason : null,
    suspendedAt: isSuspended ? new Date() : null,
  });

  let emailResult = { delivered: false, deliveryMode: 'skipped' };
  if (notifyEmail && novel.uploader?.email) {
    emailResult = await sendAdminNoticeEmail({
      to: novel.uploader.email,
      displayName: novel.uploader.displayName,
      action,
      targetLabel: novel.title,
      reason: finalReason,
    });
  }

  const log = await moderationRepository.createModerationLog({
    adminId: actorId,
    targetType: 'NOVEL',
    action,
    targetUserId: novel.uploaderId,
    targetNovelId: novel.id,
    targetLabel: novel.title,
    reason: finalReason,
    notifiedEmail: notifyEmail ? novel.uploader?.email || null : null,
    emailDelivered: Boolean(emailResult.delivered),
  });

  return {
    message: updated.isSuspended
      ? 'Đã đình chỉ hiển thị tác phẩm'
      : 'Đã khôi phục hiển thị tác phẩm',
    data: updated,
    moderationLog: toModerationLogDto(log),
    notification: emailResult,
  };
}

async function listModerationLogs({ page, limit, skip, targetType, action, q }) {
  const where = {};
  if (targetType) where.targetType = targetType;
  if (action) where.action = action;
  if (q) {
    where.OR = [
      { targetLabel: { contains: q, mode: 'insensitive' } },
      { reason: { contains: q, mode: 'insensitive' } },
      { notifiedEmail: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [total, logs] = await moderationRepository.findModerationLogsPaged({
    where,
    skip,
    take: limit,
  });

  return {
    data: logs.map(toModerationLogDto),
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

module.exports = {
  listModerationLogs,
  listUsers,
  updateNovelSuspension,
  updateUserLock,
};
