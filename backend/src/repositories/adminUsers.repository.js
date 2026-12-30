const prisma = require('../config/prisma');

const USER_LIST_SELECT = {
  UserID: true,
  Username: true,
  FullName: true,
  Email: true,
  Phone: true,
  Role: true,
  Status: true,
  CreatedAt: true,
  TeacherProfile: {
    select: {
      TeacherID: true,
      Specialization: true,
      HourlyRate: true,
      EmploymentStatus: true,
      JoinedAt: true,
    },
  },
};

async function findUsers({ where, skip, take }) {
  const [items, total, statusGrouped, roleGrouped] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      select: USER_LIST_SELECT,
      orderBy: [{ CreatedAt: 'desc' }, { UserID: 'desc' }],
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({
      by: ['Status'],
      _count: { UserID: true },
    }),
    prisma.user.groupBy({
      by: ['Role'],
      _count: { UserID: true },
    }),
  ]);

  const statusCounts = statusGrouped.reduce((acc, row) => {
    acc[row.Status] = row._count.UserID;
    return acc;
  }, {});

  const byRole = roleGrouped.reduce((acc, row) => {
    acc[row.Role] = row._count.UserID;
    return acc;
  }, {});

  return {
    items,
    total,
    summary: {
      total: (statusCounts.ACTIVE || 0) + (statusCounts.LOCKED || 0),
      active: statusCounts.ACTIVE || 0,
      locked: statusCounts.LOCKED || 0,
      byRole,
    },
  };
}

async function findUserById(userId) {
  return prisma.user.findUnique({
    where: { UserID: BigInt(userId) },
    select: USER_LIST_SELECT,
  });
}

async function createUserWithProfile({ userData, teacherProfile }) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: userData,
      select: USER_LIST_SELECT,
    });

    if (userData.Role === 'TEACHER') {
      await tx.teacher.create({
        data: {
          UserID: user.UserID,
          Specialization: teacherProfile?.Specialization || 'Tiếng Anh tổng quát',
          HourlyRate: teacherProfile?.HourlyRate ?? 250000,
          EmploymentStatus: 'ACTIVE',
          JoinedAt: new Date(),
        },
      });
    }

    return tx.user.findUnique({
      where: { UserID: user.UserID },
      select: USER_LIST_SELECT,
    });
  });
}

async function updateUserWithProfile(userId, updateData, teacherProfile) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { UserID: BigInt(userId) },
      data: updateData,
      select: USER_LIST_SELECT,
    });

    if (updateData.Role === 'TEACHER' && !updated.TeacherProfile) {
      await tx.teacher.create({
        data: {
          UserID: updated.UserID,
          Specialization: teacherProfile?.Specialization || 'Tiếng Anh tổng quát',
          HourlyRate: teacherProfile?.HourlyRate ?? 250000,
          EmploymentStatus: 'ACTIVE',
          JoinedAt: new Date(),
        },
      });
    } else if (updateData.Role === 'TEACHER' && updated.TeacherProfile && teacherProfile) {
      const teacherPatch = {};
      if (teacherProfile.Specialization !== undefined) {
        teacherPatch.Specialization = teacherProfile.Specialization;
      }
      if (teacherProfile.HourlyRate !== undefined) {
        teacherPatch.HourlyRate = teacherProfile.HourlyRate;
      }
      if (Object.keys(teacherPatch).length > 0) {
        await tx.teacher.update({
          where: { UserID: updated.UserID },
          data: teacherPatch,
        });
      }
    }

    return tx.user.findUnique({
      where: { UserID: BigInt(userId) },
      select: USER_LIST_SELECT,
    });
  });
}

async function updateUserStatus(userId, status) {
  return prisma.user.update({
    where: { UserID: BigInt(userId) },
    data: { Status: status },
    select: USER_LIST_SELECT,
  });
}

module.exports = {
  findUsers,
  findUserById,
  createUserWithProfile,
  updateUserWithProfile,
  updateUserStatus,
};
