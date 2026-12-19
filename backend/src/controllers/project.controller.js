const {
  parseProjectsListQueryDto,
  validateProjectMemberCreateDto,
  validateProjectMemberRoleDto,
  validateProjectSettingsDto,
} = require('../dto/project.dto');
const projectService = require('../services/project.service');
const { sendErrorResponse } = require('../utils/appError');

async function listProjects(req, res) {
  const queryDto = parseProjectsListQueryDto(req.query);
  try {
    const data = await projectService.listProjects(queryDto, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải bảng điều khiển cộng tác');
  }
}

async function getProjectDashboard(req, res) {
  try {
    const data = await projectService.getProjectDashboard(req.params.id, req.user);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải chi tiết dự án cộng tác');
  }
}

async function updateSettings(req, res) {
  const parsed = validateProjectSettingsDto(req.body || {});
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await projectService.updateProjectSettings({
      projectId: req.params.id,
      visibility: parsed.visibility,
      user: req.user,
    });
    return res.json({ message: 'Đã cập nhật phạm vi dự án', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật phạm vi dự án');
  }
}

async function addMember(req, res) {
  const parsed = validateProjectMemberCreateDto(req.body || {});
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const data = await projectService.addProjectMember({
      projectId: req.params.id,
      email: parsed.email,
      role: parsed.role,
      user: req.user,
    });
    return res.status(201).json({ message: 'Đã thêm thành viên vào dự án', data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể thêm thành viên');
  }
}

async function updateMemberRole(req, res) {
  const parsed = validateProjectMemberRoleDto(req.body || {});
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    await projectService.updateProjectMemberRole({
      projectId: req.params.id,
      memberId: req.params.memberId,
      role: parsed.role,
      user: req.user,
    });
    return res.json({ message: 'Đã cập nhật vai trò thành viên' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể cập nhật vai trò');
  }
}

async function removeMember(req, res) {
  try {
    await projectService.removeProjectMember({
      projectId: req.params.id,
      memberId: req.params.memberId,
      user: req.user,
    });
    return res.json({ message: 'Đã xóa thành viên khỏi dự án' });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể xóa thành viên');
  }
}

module.exports = {
  addMember,
  getProjectDashboard,
  listProjects,
  removeMember,
  updateMemberRole,
  updateSettings,
};

