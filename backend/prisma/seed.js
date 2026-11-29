const bcrypt = require('bcrypt');
const prisma = require('../src/prismaClient');

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const displayName = process.env.SEED_ADMIN_NAME?.trim() || 'Quản trị viên';

  if (!email && !password) {
    console.log('Seed skipped: register a user in the application or configure SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.');
    return;
  }

  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured together.');
  }

  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must contain at least 8 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { displayName, passwordHash, role: 'ADMIN', isLocked: false },
    create: { email, displayName, passwordHash, role: 'ADMIN' },
  });

  console.log(`Administrator seed completed for ${email}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
