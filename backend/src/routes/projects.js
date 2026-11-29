const express = require('express');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { roleFromNovel, hasProjectRole } = require('../utils/permissions');
const { summarizeChapterProgress } = require('../utils/chapterOrdering');

const router = express.Router();
const VISIBILITIES = new Set(['PRIVATE', 'TEAM', 'PUBLIC']);
const MEMBER_ROLES = new Set(['EDITOR', 'REVIEWER', 'VIEWER']);

const accessInclude = (userId) => ({
  members: { where: { userId }, select: { id: true, userId: true, role: true } },
});

async function loadProject(projectId, user) {
  const project = await prisma.novel.findUnique({
    where: { id: projectId },
    include: accessInclude(user.sub),
  });
  if (!project) return { error: [404, 'Không tìm thấy dự án dịch'] };
  const accessRole = roleFromNovel(project, user);
  if (!accessRole && project.visibility !== 'PUBLIC') {
    return { error: [403, 'Bạn không có quyền truy cập dự án này'] };
  }
  return { project, accessRole: accessRole || 'PUBLIC' };
}

router.get('/', authenticate, async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();
    const scope = req.query.scope === 'public' ? 'public' : 'all';
    const visibility = req.query.visibility && VISIBILITIES.has(req.query.visibility)
      ? req.query.visibility
      : undefined;
    const accessWhere = req.user.role === 'ADMIN'
      ? {}
      : scope === 'public'
        ? { visibility: 'PUBLIC' }
        : { OR: [{ uploaderId: req.user.sub }, { members: { some: { userId: req.user.sub } } }, { visibility: 'PUBLIC' }] };
    const where = {
      ...accessWhere,
      ...(visibility && { visibility }),
      ...(query && {
        AND: [{ OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { author: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
        ] }],
      }),
    };

    const projects = await prisma.novel.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        uploader: { select: { id: true, displayName: true } },
        genres: { include: { genre: true } },
        members: {
          where: { userId: req.user.sub },
          select: { id: true, userId: true, role: true },
        },
        chapters: {
          select: {
            status: true,
            segments: { select: { status: true } },
            qaIssues: { where: { ignored: false }, select: { id: true } },
          },
        },
        _count: { select: { chapters: true, members: true, glossaryTerms: true } },
      },
    });

    const data = projects.map((project) => {
      const segments = project.chapters.flatMap((chapter) => chapter.segments);
      const progress = summarizeChapterProgress(segments);
      const chapterStatuses = project.chapters.reduce((acc, chapter) => {
        acc[chapter.status] = (acc[chapter.status] || 0) + 1;
        return acc;
      }, {});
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
        accessRole: roleFromNovel(project, req.user) || 'PUBLIC',
        memberCount: project._count.members + 1,
        totalChapters: project._count.chapters,
        totalGlossaryTerms: project._count.glossaryTerms,
        openQaIssues: project.chapters.reduce((sum, chapter) => sum + chapter.qaIssues.length, 0),
        chapterStatuses,
        ...progress,
      };
    });
    return res.json({ data });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể tải bảng điều khiển cộng tác' });
  }
});

router.get('/:id/dashboard', authenticate, async (req, res) => {
  try {
    const access = await loadProject(req.params.id, req.user);
    if (access.error) return res.status(access.error[0]).json({ message: access.error[1] });
    const isMember = access.accessRole !== 'PUBLIC';
    const canManageMembers = access.accessRole === 'OWNER';
    const project = await prisma.novel.findUnique({
      where: { id: req.params.id },
      include: {
        uploader: { select: { id: true, displayName: true, email: canManageMembers } },
        genres: { include: { genre: true } },
        members: {
          include: { user: { select: { id: true, displayName: true, email: canManageMembers } } },
          orderBy: { createdAt: 'asc' },
        },
        chapters: {
          where: isMember ? {} : { status: 'PUBLISHED' },
          orderBy: { chapterNumber: 'asc' },
          select: {
            id: true, chapterNumber: true, title: true, status: true, wordCount: true, updatedAt: true,
            segments: { select: { status: true } },
            qaIssues: { where: { ignored: false }, select: { id: true, severity: true } },
          },
        },
        _count: { select: { chapters: true, glossaryTerms: true, members: true } },
      },
    });
    const segments = project.chapters.flatMap((chapter) => chapter.segments);
    const chapters = project.chapters.map(({ segments: chapterSegments, qaIssues, ...chapter }) => ({
      ...chapter,
      ...summarizeChapterProgress(chapterSegments),
      openQaIssues: qaIssues.length,
      blockingQaIssues: qaIssues.filter((issue) => issue.severity === 'ERROR').length,
    }));
    return res.json({
      data: {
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
        totalChapters: project._count.chapters,
        totalGlossaryTerms: isMember ? project._count.glossaryTerms : undefined,
        chapters,
        members: isMember ? [
          { id: `owner:${project.uploader.id}`, userId: project.uploader.id, role: 'OWNER', user: project.uploader },
          ...project.members,
        ] : undefined,
        ...summarizeChapterProgress(segments),
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể tải chi tiết dự án cộng tác' });
  }
});

router.patch('/:id/settings', authenticate, async (req, res) => {
  const { visibility } = req.body || {};
  if (!VISIBILITIES.has(visibility)) return res.status(400).json({ message: 'Phạm vi dự án không hợp lệ' });
  try {
    const access = await loadProject(req.params.id, req.user);
    if (access.error) return res.status(access.error[0]).json({ message: access.error[1] });
    if (!hasProjectRole(access.accessRole, ['OWNER'])) return res.status(403).json({ message: 'Chỉ chủ dự án được đổi phạm vi truy cập' });
    const project = await prisma.novel.update({ where: { id: req.params.id }, data: { visibility } });
    return res.json({ message: 'Đã cập nhật phạm vi dự án', data: project });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể cập nhật phạm vi dự án' });
  }
});

router.post('/:id/members', authenticate, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const role = String(req.body?.role || '').toUpperCase();
  if (!email || !MEMBER_ROLES.has(role)) return res.status(400).json({ message: 'Email hoặc vai trò không hợp lệ' });
  try {
    const access = await loadProject(req.params.id, req.user);
    if (access.error) return res.status(access.error[0]).json({ message: access.error[1] });
    if (!hasProjectRole(access.accessRole, ['OWNER'])) return res.status(403).json({ message: 'Chỉ chủ dự án được quản lý thành viên' });
    const target = await prisma.user.findUnique({ where: { email } });
    if (!target) return res.status(404).json({ message: 'Chưa có tài khoản nào dùng email này' });
    if (target.id === access.project.uploaderId) return res.status(400).json({ message: 'Người này đã là chủ dự án' });
    if (target.isLocked) return res.status(400).json({ message: 'Không thể thêm tài khoản đang bị khóa' });
    const member = await prisma.projectMember.upsert({
      where: { novelId_userId: { novelId: req.params.id, userId: target.id } },
      update: { role },
      create: { novelId: req.params.id, userId: target.id, role },
      include: { user: { select: { id: true, displayName: true, email: true } } },
    });
    return res.status(201).json({ message: 'Đã thêm thành viên vào dự án', data: member });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể thêm thành viên' });
  }
});

router.patch('/:id/members/:memberId', authenticate, async (req, res) => {
  const role = String(req.body?.role || '').toUpperCase();
  if (!MEMBER_ROLES.has(role)) return res.status(400).json({ message: 'Vai trò không hợp lệ' });
  try {
    const access = await loadProject(req.params.id, req.user);
    if (access.error) return res.status(access.error[0]).json({ message: access.error[1] });
    if (!hasProjectRole(access.accessRole, ['OWNER'])) return res.status(403).json({ message: 'Chỉ chủ dự án được quản lý thành viên' });
    const result = await prisma.projectMember.updateMany({
      where: { id: req.params.memberId, novelId: req.params.id }, data: { role },
    });
    if (!result.count) return res.status(404).json({ message: 'Không tìm thấy thành viên' });
    return res.json({ message: 'Đã cập nhật vai trò thành viên' });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể cập nhật vai trò' });
  }
});

router.delete('/:id/members/:memberId', authenticate, async (req, res) => {
  try {
    const access = await loadProject(req.params.id, req.user);
    if (access.error) return res.status(access.error[0]).json({ message: access.error[1] });
    if (!hasProjectRole(access.accessRole, ['OWNER'])) return res.status(403).json({ message: 'Chỉ chủ dự án được quản lý thành viên' });
    const result = await prisma.projectMember.deleteMany({ where: { id: req.params.memberId, novelId: req.params.id } });
    if (!result.count) return res.status(404).json({ message: 'Không tìm thấy thành viên' });
    return res.json({ message: 'Đã xóa thành viên khỏi dự án' });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể xóa thành viên' });
  }
});

module.exports = router;
