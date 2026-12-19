const {
  parseAdminUserListQueryDto,
  parseModerationLogQueryDto,
  validateAdminLockChangeDto,
  validateNovelSuspensionDto,
} = require('../dto/admin.dto');
const adminService = require('../services/admin.service');
const { sendErrorResponse } = require('../utils/appError');

async function getUsers(req, res) {
  const queryDto = parseAdminUserListQueryDto(req.query);
  try {
    const result = await adminService.listUsers(queryDto);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải danh sách người dùng');
  }
}

async function updateUserLock(req, res) {
  const errorMessage = validateAdminLockChangeDto({
    actorId: req.user.sub,
    targetId: req.params.id,
    isLocked: req.body?.isLocked,
  });
  if (errorMessage) return res.status(400).json({ message: errorMessage });

  try {
    const result = await adminService.updateUserLock({
      actorId: req.user.sub,
      targetId: req.params.id,
      isLocked: req.body.isLocked,
      reason: req.body?.reason,
      notifyEmail: req.body?.notifyEmail !== false,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật trạng thái tài khoản');
  }
}

async function updateNovelSuspension(req, res) {
  const errorMessage = validateNovelSuspensionDto({
    isSuspended: req.body?.isSuspended,
    reason: req.body?.reason,
  });
  if (errorMessage) return res.status(400).json({ message: errorMessage });

  try {
    const result = await adminService.updateNovelSuspension({
      actorId: req.user.sub,
      novelId: req.params.id,
      isSuspended: req.body.isSuspended,
      reason: req.body?.reason,
      notifyEmail: req.body?.notifyEmail !== false,
    });
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật trạng thái đình chỉ tác phẩm');
  }
}

async function getModerationLogs(req, res) {
  const queryDto = parseModerationLogQueryDto(req.query);
  try {
    const result = await adminService.listModerationLogs(queryDto);
    return res.json(result);
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải lịch sử kiểm duyệt');
  }
}

module.exports = {
  getModerationLogs,
  getUsers,
  updateNovelSuspension,
  updateUserLock,
};
