const auditRepository = require('../repositories/audit.repository');

const SENSITIVE_KEY_PATTERN = /(passwordhash|password|secret|token)/i;

function sanitizeValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'bigint') {
    const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
    return val <= maxSafe && val >= -maxSafe ? Number(val) : val.toString();
  }
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && typeof val.toNumber === 'function') {
    return val.toNumber();
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeValue(item));
  }
  if (typeof val === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(val)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) continue;
      clean[k] = sanitizeValue(v);
    }
    return clean;
  }
  return val;
}

function getClientIp(req) {
  if (!req) return null;
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 45);
  }
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 45) || null;
}

async function recordAudit({
  userId = null,
  action,
  entityName,
  entityId = null,
  oldValues = null,
  newValues = null,
  req = null,
}) {
  try {
    const safeUserId = userId !== null && userId !== undefined ? BigInt(userId) : null;
    const safeEntityId = entityId !== null && entityId !== undefined ? BigInt(entityId) : null;
    const userAgent = req?.headers?.['user-agent']
      ? String(req.headers['user-agent']).slice(0, 255)
      : null;

    await auditRepository.createAuditLog({
      UserID: safeUserId,
      Action: String(action).slice(0, 100),
      EntityName: String(entityName).slice(0, 100),
      EntityID: safeEntityId,
      OldValues: oldValues ? sanitizeValue(oldValues) : null,
      NewValues: newValues ? sanitizeValue(newValues) : null,
      IpAddress: getClientIp(req),
      UserAgent: userAgent,
    });
  } catch (err) {
    console.warn(`[AuditLog Warning] Failed to record ${action} on ${entityName}:`, err.message);
  }
}

async function queryAuditLogs({
  search = '',
  action = '',
  entityName = '',
  userId = '',
  fromDate = '',
  toDate = '',
  page = 1,
  limit = 20,
}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};

  if (action) where.Action = action;
  if (entityName) where.EntityName = entityName;
  if (userId && /^\d+$/.test(String(userId))) {
    where.UserID = BigInt(userId);
  }

  if (fromDate || toDate) {
    where.CreatedAt = {};
    if (fromDate) {
      where.CreatedAt.gte = new Date(`${fromDate}T00:00:00.000Z`);
    }
    if (toDate) {
      where.CreatedAt.lte = new Date(`${toDate}T23:59:59.999Z`);
    }
  }

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { Action: { contains: q } },
      { EntityName: { contains: q } },
      { IpAddress: { contains: q } },
      {
        User: {
          is: {
            OR: [{ Username: { contains: q } }, { FullName: { contains: q } }],
          },
        },
      },
    ];
  }

  const { items, total, filters } = await auditRepository.findAuditLogs({
    where,
    skip: (safePage - 1) * safeLimit,
    take: safeLimit,
  });

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
    filters,
  };
}

module.exports = {
  recordAudit,
  queryAuditLogs,
  sanitizeValue,
};
