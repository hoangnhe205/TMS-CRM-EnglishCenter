const prisma = require('../config/prisma');

async function createAuditLog(data) {
  return prisma.auditLog.create({
    data,
  });
}

async function findAuditLogs({ where, skip, take }) {
  const [items, total, distinctActions, distinctEntities] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take,
      orderBy: [{ CreatedAt: 'desc' }, { AuditLogID: 'desc' }],
      include: {
        User: {
          select: {
            UserID: true,
            Username: true,
            FullName: true,
            Role: true,
          },
        },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      select: { Action: true },
      distinct: ['Action'],
      orderBy: { Action: 'asc' },
    }),
    prisma.auditLog.findMany({
      select: { EntityName: true },
      distinct: ['EntityName'],
      orderBy: { EntityName: 'asc' },
    }),
  ]);

  return {
    items,
    total,
    filters: {
      actions: distinctActions.map((a) => a.Action),
      entityNames: distinctEntities.map((e) => e.EntityName),
    },
  };
}

module.exports = {
  createAuditLog,
  findAuditLogs,
};
