const bcrypt = require('bcryptjs');
const AppError = require('../utils/appError');
const adminUsersRepository = require('../repositories/adminUsers.repository');
const auditService = require('./audit.service');

async function listUsers({ search = '', role = '', status = '', page = 1, limit = 20 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};

  if (role) where.Role = role;
  if (status) where.Status = status;

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { Username: { contains: q } },
      { FullName: { contains: q } },
      { Email: { contains: q } },
      { Phone: { contains: q } },
    ];
  }

  const { items, total, summary } = await adminUsersRepository.findUsers({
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
    summary,
  };
}

async function createUser(payload, actor, req) {
  const passwordHash = await bcrypt.hash(payload.Password, 10);

  const user = await adminUsersRepository.createUserWithProfile({
    userData: {
      Username: payload.Username,
      PasswordHash: passwordHash,
      FullName: payload.FullName,
      Email: payload.Email,
      Phone: payload.Phone || null,
      Role: payload.Role,
      Status: 'ACTIVE',
    },
    teacherProfile:
      payload.Role === 'TEACHER'
        ? {
            Specialization: payload.Specialization || 'Tiếng Anh tổng quát',
            HourlyRate: payload.HourlyRate ?? 250000,
          }
        : null,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_USER',
    entityName: 'Users',
    entityId: user.UserID,
    oldValues: null,
    newValues: user,
    req,
  });

  return user;
}

async function updateUser(targetId, payload, actor, req) {
  const existing = await adminUsersRepository.findUserById(targetId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy người dùng');
  }

  if (BigInt(targetId) === BigInt(actor.UserID) && payload.Role && payload.Role !== 'ADMIN') {
    throw new AppError(400, 'Không thể tự hạ quyền ADMIN của chính tài khoản đang đăng nhập');
  }

  const updateData = {};
  if (payload.FullName !== undefined) updateData.FullName = payload.FullName;
  if (payload.Email !== undefined) updateData.Email = payload.Email;
  if (payload.Phone !== undefined) updateData.Phone = payload.Phone || null;
  if (payload.Role !== undefined) updateData.Role = payload.Role;

  let passwordChanged = false;
  if (payload.Password && payload.Password.trim()) {
    updateData.PasswordHash = await bcrypt.hash(payload.Password, 10);
    passwordChanged = true;
  }

  const teacherProfile =
    payload.Specialization !== undefined || payload.HourlyRate !== undefined
      ? {
          Specialization: payload.Specialization,
          HourlyRate: payload.HourlyRate,
        }
      : null;

  const updated = await adminUsersRepository.updateUserWithProfile(
    targetId,
    updateData,
    teacherProfile
  );

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_USER',
    entityName: 'Users',
    entityId: updated.UserID,
    oldValues: existing,
    newValues: passwordChanged ? { ...updated, PasswordReset: true } : updated,
    req,
  });

  return updated;
}

async function changeUserStatus(targetId, status, actor, req) {
  const existing = await adminUsersRepository.findUserById(targetId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy người dùng');
  }

  if (BigInt(targetId) === BigInt(actor.UserID) && status === 'LOCKED') {
    throw new AppError(400, 'Không thể tự khóa chính tài khoản ADMIN đang đăng nhập');
  }

  const updated = await adminUsersRepository.updateUserStatus(targetId, status);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: status === 'LOCKED' ? 'LOCK_USER' : 'UNLOCK_USER',
    entityName: 'Users',
    entityId: updated.UserID,
    oldValues: { Username: existing.Username, Status: existing.Status },
    newValues: { Username: updated.Username, Status: updated.Status },
    req,
  });

  return updated;
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  changeUserStatus,
};
