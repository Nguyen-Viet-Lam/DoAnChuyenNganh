const { toProjectListItemDto } = require('../dto/project.dto');
const projectRepository = require('../repositories/project.repository');
const userRepository = require('../repositories/user.repository');
const { createHttpError } = require('../utils/appError');
const { summarizeChapterProgress, summarizeNovelProgress } = require('../utils/chapterOrdering');
const { hasProjectRole, roleFromNovel } = require('../utils/permissions');

async function ensureProjectAccess(projectId, user) {
  const project = await projectRepository.findProjectAccessById(projectId, user.sub);
  if (!project) {
    throw createHttpError(404, 'Không tìm thấy dự án dịch');
  }
  const accessRole = roleFromNovel(project, user);
  if (!accessRole && project.visibility !== 'PUBLIC') {
    throw createHttpError(403, 'Bạn không có quyền truy cập dự án này');
  }
  return { project, accessRole: accessRole || 'PUBLIC' };
}

async function listProjects({ q, scope, visibility }, user) {
  const accessWhere = user.role === 'ADMIN'
    ? {}
    : scope === 'public'
      ? { visibility: 'PUBLIC' }
      : { OR: [{ uploaderId: user.sub }, { members: { some: { userId: user.sub } } }, { visibility: 'PUBLIC' }] };

  const where = {
    ...accessWhere,
    ...(visibility && { visibility }),
    ...(q && {
      AND: [{
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { author: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      }],
    }),
  };

  const projects = await projectRepository.findProjectsList({ where, userId: user.sub });
  return projects.map((project) => toProjectListItemDto(project, user));
}

async function getProjectDashboard(projectId, user) {
  const access = await ensureProjectAccess(projectId, user);
  const isMember = access.accessRole !== 'PUBLIC';
  const canManageMembers = access.accessRole === 'OWNER';

  const project = await projectRepository.findProjectDashboardById({
    projectId,
    isMember,
    canManageMembers,
  });

  const chapters = project.chapters.map(({ segments: chapterSegments, qaIssues, ...chapter }) => ({
    ...chapter,
    ...summarizeChapterProgress(chapterSegments),
    openQaIssues: qaIssues.length,
    blockingQaIssues: qaIssues.filter((issue) => issue.severity === 'ERROR').length,
  }));

  return {
    id: project.id,
    title: project.title,
    author: project.author,
    description: project.description,
    coverUrl: project.coverUrl,
    status: project.status,
    visibility: project.visibility,
    sourceLanguage: project.sourceLanguage,
    targetLanguage: project.targetLanguage,
    updatedAt: project.updatedAt,
    owner: project.uploader,
    genres: project.genres.map((item) => item.genre),
    accessRole: access.accessRole,
    memberCount: project._count.members + 1,
    totalChapters: isMember ? project._count.chapters : project.chapters.length,
    totalGlossaryTerms: isMember ? project._count.glossaryTerms : undefined,
    chapters,
    members: isMember
      ? [
          { id: `owner:${project.uploader.id}`, userId: project.uploader.id, role: 'OWNER', user: project.uploader },
          ...project.members,
        ]
      : undefined,
    ...summarizeNovelProgress(project.chapters),
  };
}

async function updateProjectSettings({ projectId, visibility, user }) {
  const access = await ensureProjectAccess(projectId, user);
  if (!hasProjectRole(access.accessRole, ['OWNER'])) {
    throw createHttpError(403, 'Chỉ chủ dự án được đổi phạm vi truy cập');
  }
  return projectRepository.updateProjectVisibility(projectId, visibility);
}

async function addProjectMember({ projectId, email, role, user }) {
  const access = await ensureProjectAccess(projectId, user);
  if (!hasProjectRole(access.accessRole, ['OWNER'])) {
    throw createHttpError(403, 'Chỉ chủ dự án được quản lý thành viên');
  }

  const target = await userRepository.findUserByEmail(email);
  if (!target) {
    throw createHttpError(404, 'Chưa có tài khoản nào dùng email này');
  }
  if (target.id === access.project.uploaderId) {
    throw createHttpError(400, 'Người này đã là chủ dự án');
  }
  if (target.isLocked) {
    throw createHttpError(400, 'Không thể thêm tài khoản đang bị khóa');
  }

  return projectRepository.upsertProjectMember({
    novelId: projectId,
    userId: target.id,
    role,
  });
}

async function updateProjectMemberRole({ projectId, memberId, role, user }) {
  const access = await ensureProjectAccess(projectId, user);
  if (!hasProjectRole(access.accessRole, ['OWNER'])) {
    throw createHttpError(403, 'Chỉ chủ dự án được quản lý thành viên');
  }

  const result = await projectRepository.updateProjectMemberRole({
    memberId,
    novelId: projectId,
    role,
  });
  if (!result.count) {
    throw createHttpError(404, 'Không tìm thấy thành viên');
  }
}

async function removeProjectMember({ projectId, memberId, user }) {
  const access = await ensureProjectAccess(projectId, user);
  if (!hasProjectRole(access.accessRole, ['OWNER'])) {
    throw createHttpError(403, 'Chỉ chủ dự án được quản lý thành viên');
  }

  const result = await projectRepository.deleteProjectMember({
    memberId,
    novelId: projectId,
  });
  if (!result.count) {
    throw createHttpError(404, 'Không tìm thấy thành viên');
  }
}

module.exports = {
  addProjectMember,
  getProjectDashboard,
  listProjects,
  removeProjectMember,
  updateProjectMemberRole,
  updateProjectSettings,
};

