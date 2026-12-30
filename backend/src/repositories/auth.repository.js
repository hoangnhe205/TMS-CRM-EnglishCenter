const prisma = require('../config/prisma');
const { SAFE_USER_AUTH_SELECT } = require('../middlewares/auth.middleware');

const PRIMARY_DEMO_USERNAMES = [
  'admin',
  'director',
  'sales',
  'academic',
  'teacher',
  'accountant',
  'student',
  'parent',
];

async function findByIdentifier(identifier) {
  const clean = identifier.trim();
  return prisma.user.findFirst({
    where: {
      OR: [{ Username: clean }, { Email: clean }],
    },
    select: {
      ...SAFE_USER_AUTH_SELECT,
      PasswordHash: true,
    },
  });
}

async function findByIdWithPassword(userId) {
  return prisma.user.findUnique({
    where: { UserID: BigInt(userId) },
    select: {
      UserID: true,
      Username: true,
      PasswordHash: true,
      Status: true,
    },
  });
}

async function updatePassword(userId, passwordHash) {
  return prisma.user.update({
    where: { UserID: BigInt(userId) },
    data: { PasswordHash: passwordHash },
    select: { UserID: true, Username: true },
  });
}

async function findDemoAccounts() {
  return prisma.user.findMany({
    where: {
      Username: { in: PRIMARY_DEMO_USERNAMES },
    },
    select: SAFE_USER_AUTH_SELECT,
    orderBy: { UserID: 'asc' },
  });
}

async function findDemoAccountForSwitch({ username, role }) {
  if (username) {
    return prisma.user.findUnique({
      where: { Username: username.trim() },
      select: SAFE_USER_AUTH_SELECT,
    });
  }
  if (role) {
    // Prefer primary demo account of that role first
    const primary = await prisma.user.findFirst({
      where: {
        Role: role,
        Username: { in: PRIMARY_DEMO_USERNAMES },
        Status: 'ACTIVE',
      },
      select: SAFE_USER_AUTH_SELECT,
      orderBy: { UserID: 'asc' },
    });
    if (primary) return primary;
    return prisma.user.findFirst({
      where: { Role: role, Status: 'ACTIVE' },
      select: SAFE_USER_AUTH_SELECT,
      orderBy: { UserID: 'asc' },
    });
  }
  return null;
}

module.exports = {
  PRIMARY_DEMO_USERNAMES,
  findByIdentifier,
  findByIdWithPassword,
  updatePassword,
  findDemoAccounts,
  findDemoAccountForSwitch,
};
