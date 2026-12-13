const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../prismaClient');
const { authenticate } = require('../middleware/auth');
const { normalizeEmail, validateRegistration } = require('../utils/validation');

const router = express.Router();
const SALT_ROUNDS = 10;

router.post('/register', async (req, res) => {
  const { email, password, displayName } = req.body;
  const validation = validateRegistration({ email, password, displayName });
  if (validation.error) return res.status(400).json({ message: validation.error });

  try {
    const existing = await prisma.user.findUnique({ where: { email: validation.normalizedEmail } });
    if (existing) return res.status(409).json({ message: 'Email đã được sử dụng' });

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        email: validation.normalizedEmail,
        passwordHash,
        displayName: validation.normalizedName,
      },
    });

    return res.status(201).json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: 'Email đã được sử dụng' });
    return res.status(500).json({ message: 'Không thể tạo tài khoản lúc này' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Thiếu email hoặc mật khẩu' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
    if (!user) return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
    if (user.isLocked) return res.status(403).json({ message: 'Tài khoản đã bị khóa' });

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });

    const token = jwt.sign(
      { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({ token });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể đăng nhập lúc này' });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    await prisma.user.update({
      where: { id: req.user.sub },
      data: { tokenVersion: { increment: 1 } },
    });
    return res.json({ message: 'Đăng xuất thành công' });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể đăng xuất lúc này' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } });
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });

    return res.json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Không thể tải thông tin tài khoản' });
  }
});

// Cập nhật thông tin cá nhân (displayName)
router.put('/profile', authenticate, async (req, res) => {
  const { displayName } = req.body;
  if (!displayName || !displayName.trim() || displayName.trim().length > 80) {
    return res.status(400).json({ message: 'Vui lòng cung cấp tên hiển thị hợp lệ' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: req.user.sub },
      data: { displayName: displayName.trim() },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        updatedAt: true,
      },
    });

    return res.json({
      message: 'Cập nhật thông tin cá nhân thành công',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi cập nhật thông tin cá nhân' });
  }
});

// Đổi mật khẩu
router.put('/change-password', authenticate, async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    return res.status(400).json({ message: 'Vui lòng cung cấp mật khẩu cũ và mật khẩu mới' });
  }

  if (newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ message: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } });
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ message: 'Mật khẩu hiện tại không chính xác' });
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
      select: { id: true, role: true, tokenVersion: true },
    });
    const token = jwt.sign(
      { sub: updatedUser.id, role: updatedUser.role, tokenVersion: updatedUser.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({ message: 'Đổi mật khẩu thành công', token });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi khi đổi mật khẩu' });
  }
});

module.exports = router;
