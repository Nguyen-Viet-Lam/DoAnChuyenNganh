const prisma = require('../config/database');

async function findLatestOtpByUserAndPurpose(userId, purpose) {
  return prisma.emailOtp.findFirst({
    where: { userId, purpose },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
}

async function replaceActiveOtp({ userId, purpose, codeHash, expiresAt, now }) {
  return prisma.$transaction(async (tx) => {
    await tx.emailOtp.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: now },
    });
    return tx.emailOtp.create({
      data: { userId, purpose, codeHash, expiresAt },
    });
  });
}

async function findActiveOtp({ userId, purpose, now }) {
  return prisma.emailOtp.findFirst({
    where: {
      userId,
      purpose,
      usedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
  });
}

async function incrementOtpAttempts(id) {
  return prisma.emailOtp.update({
    where: { id },
    data: { attempts: { increment: 1 } },
  });
}

module.exports = {
  findActiveOtp,
  findLatestOtpByUserAndPurpose,
  incrementOtpAttempts,
  replaceActiveOtp,
};

