const express = require('express');
const prisma = require('../prismaClient');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { parseUserListQuery, validateLockChange } = require('../utils/adminUsers');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/users', async (req, res) => {
  const { page, limit, q, skip } = parseUserListQuery(req.query);
  const where = q
    ? {
        OR: [
          { email: { contains: q, mode: 'insensitive' } },
          { displayName: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  try {
    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isLocked: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          isLocked: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { novels: true } },
        },
      }),
    ]);

    return res.json({
      data: users.map((user) => ({ ...user, totalNovels: user._count.novels, _count: undefined })),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể tải danh sách người dùng' });
  }
});

router.patch('/users/:id/lock', async (req, res) => {
  const errorMessage = validateLockChange({
    actorId: req.user.sub,
    targetId: req.params.id,
    isLocked: req.body?.isLocked,
  });
  if (errorMessage) return res.status(400).json({ message: errorMessage });

  try {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!target) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { isLocked: req.body.isLocked },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isLocked: true,
        updatedAt: true,
      },
    });

    return res.json({
      message: updated.isLocked ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể cập nhật trạng thái tài khoản' });
  }
});

module.exports = router;
