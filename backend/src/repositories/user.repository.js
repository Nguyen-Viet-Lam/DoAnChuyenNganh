const prisma = require('../config/database');

async function findUserById(id) {
  return prisma.user.findUnique({ where: { id } });
}

async function findUserByEmail(email) {
  return prisma.user.findUnique({ where: { email } });
}

async function createUser({ email, passwordHash, displayName, emailVerified = false }) {
  return prisma.user.create({
    data: { email, passwordHash, displayName, emailVerified },
  });
}

async function verifyUserEmailAndConsumeOtp({ userId, otpId, verifiedAt }) {
  return prisma.$transaction(async (tx) => {
    await tx.emailOtp.update({
      where: { id: otpId },
      data: { usedAt: verifiedAt },
    });
    return tx.user.update({
      where: { id: userId },
      data: { emailVerified: true, emailVerifiedAt: verifiedAt },
      select: { id: true, email: true, displayName: true, role: true, emailVerified: true, tokenVersion: true },
    });
  });
}

async function resetUserPasswordAndConsumeOtp({ userId, otpId, passwordHash, emailVerifiedAt, now }) {
  return prisma.$transaction(async (tx) => {
    await tx.emailOtp.update({
      where: { id: otpId },
      data: { usedAt: now },
    });
    return tx.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        emailVerified: true,
        emailVerifiedAt: emailVerifiedAt || now,
      },
    });
  });
}

async function incrementUserTokenVersion(userId) {
  return prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
}

async function updateUserDisplayName(userId, displayName) {
  return prisma.user.update({
    where: { id: userId },
    data: { displayName },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      emailVerified: true,
      updatedAt: true,
    },
  });
}

async function updateUserPasswordAndTokenVersion(userId, passwordHash) {
  return prisma.user.update({
    where: { id: userId },
    data: { passwordHash, tokenVersion: { increment: 1 } },
    select: { id: true, role: true, tokenVersion: true },
  });
}

async function findAdminUsersPaged({ where, skip, take }) {
  return Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: [{ isLocked: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isLocked: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { novels: true } },
      },
    }),
  ]);
}

async function findUserLockTargetById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, displayName: true, role: true, isLocked: true },
  });
}

async function updateUserLockStatus(id, isLocked) {
  return prisma.user.update({
    where: { id },
    data: {
      isLocked,
      ...(isLocked ? { tokenVersion: { increment: 1 } } : {}),
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      isLocked: true,
      updatedAt: true,
    },
  });
}

async function getAdminUserStats() {
  return Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isLocked: true } }),
    prisma.user.count({ where: { role: 'USER', novels: { some: {} } } }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, displayName: true, email: true, role: true, isLocked: true, createdAt: true },
    }),
  ]);
}

module.exports = {
  createUser,
  findAdminUsersPaged,
  findUserByEmail,
  findUserById,
  findUserLockTargetById,
  getAdminUserStats,
  incrementUserTokenVersion,
  resetUserPasswordAndConsumeOtp,
  updateUserDisplayName,
  updateUserLockStatus,
  updateUserPasswordAndTokenVersion,
  verifyUserEmailAndConsumeOtp,
};

