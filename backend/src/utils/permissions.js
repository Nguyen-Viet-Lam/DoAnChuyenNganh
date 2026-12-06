const prisma = require('../prismaClient');

const ROLE_LEVEL = Object.freeze({ VIEWER: 1, EDITOR: 2, REVIEWER: 3, OWNER: 4 });

function roleFromNovel(novel, user) {
  if (!novel || !user) return null;
  if (user.role === 'ADMIN' || novel.uploaderId === user.sub) return 'OWNER';
  const membership = Array.isArray(novel.members)
    ? novel.members.find((item) => item.userId === user.sub)
    : novel.members;
  return membership?.role || null;
}

async function getProjectRole(novelOrId, user) {
  if (!user) return null;
  if (typeof novelOrId !== 'string') return roleFromNovel(novelOrId, user);
  const novel = await prisma.novel.findUnique({
    where: { id: novelOrId },
    select: {
      uploaderId: true,
      members: { where: { userId: user.sub }, select: { userId: true, role: true } },
    },
  });
  return roleFromNovel(novel, user);
}

function hasProjectRole(role, allowedRoles) {
  return Boolean(role && allowedRoles.includes(role));
}

function canViewNovel(novel, user) {
  return Boolean(roleFromNovel(novel, user) || novel?.visibility === 'PUBLIC');
}

function canAccessWorkspace(novel, user) {
  return Boolean(roleFromNovel(novel, user));
}

function canManageContent(novel, user) {
  return hasProjectRole(roleFromNovel(novel, user), ['OWNER', 'EDITOR']);
}

function canEditNovel(novel, user) {
  return hasProjectRole(roleFromNovel(novel, user), ['OWNER', 'EDITOR', 'REVIEWER']);
}

module.exports = {
  ROLE_LEVEL, roleFromNovel, getProjectRole, hasProjectRole,
  canViewNovel, canAccessWorkspace, canManageContent, canEditNovel,
};
