const { MEMBER_ROLES, NOVEL_VISIBILITIES } = require('../entities/enums');
const { formatProjectListItem } = require('../utils/projectSummary');
const { normalizeEmail } = require('../utils/validation');

function parseProjectsListQueryDto(query = {}) {
  const q = String(query.q || '').trim();
  const scope = query.scope === 'public' ? 'public' : 'all';
  const visibility = query.visibility && NOVEL_VISIBILITIES.has(query.visibility)
    ? query.visibility
    : undefined;
  return { q, scope, visibility };
}

function validateProjectSettingsDto(body = {}) {
  const { visibility } = body;
  if (!NOVEL_VISIBILITIES.has(visibility)) {
    return { error: 'Phạm vi dự án không hợp lệ' };
  }
  return { visibility };
}

function validateProjectMemberCreateDto(body = {}) {
  const email = normalizeEmail(body.email);
  const role = String(body.role || '').toUpperCase();
  if (!email || !MEMBER_ROLES.has(role)) {
    return { error: 'Email hoặc vai trò không hợp lệ' };
  }
  return { email, role };
}

function validateProjectMemberRoleDto(body = {}) {
  const role = String(body.role || '').toUpperCase();
  if (!MEMBER_ROLES.has(role)) {
    return { error: 'Vai trò không hợp lệ' };
  }
  return { role };
}

function toProjectListItemDto(project, user) {
  return formatProjectListItem(project, user);
}

module.exports = {
  parseProjectsListQueryDto,
  validateProjectSettingsDto,
  validateProjectMemberCreateDto,
  validateProjectMemberRoleDto,
  toProjectListItemDto,
};
