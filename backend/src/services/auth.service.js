const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const AppError = require('../utils/appError');
const authRepository = require('../repositories/auth.repository');
const auditService = require('./audit.service');

function signToken(user) {
  return jwt.sign(
    {
      userId: Number(user.UserID),
      username: user.Username,
      role: user.Role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function stripPasswordHash(user) {
  if (!user) return null;
  // eslint-disable-next-line no-unused-vars
  const { PasswordHash, ...safeUser } = user;
  return safeUser;
}

async function login({ identifier, password }, req) {
  const userWithHash = await authRepository.findByIdentifier(identifier);
  if (!userWithHash) {
    throw new AppError(401, 'Tên đăng nhập hoặc mật khẩu không chính xác');
  }

  const isMatch = await bcrypt.compare(password, userWithHash.PasswordHash);
  if (!isMatch) {
    throw new AppError(401, 'Tên đăng nhập hoặc mật khẩu không chính xác');
  }

  if (userWithHash.Status === 'LOCKED') {
    throw new AppError(403, 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.');
  }

  const user = stripPasswordHash(userWithHash);
  const token = signToken(user);

  await auditService.recordAudit({
    userId: user.UserID,
    action: 'LOGIN',
    entityName: 'Users',
    entityId: user.UserID,
    newValues: { Username: user.Username, Role: user.Role, Method: 'PASSWORD' },
    req,
  });

  return { token, user };
}

async function changePassword(userId, { currentPassword, newPassword }, req) {
  const userRecord = await authRepository.findByIdWithPassword(userId);
  if (!userRecord) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }

  const isMatch = await bcrypt.compare(currentPassword, userRecord.PasswordHash);
  if (!isMatch) {
    throw new AppError(400, 'Mật khẩu hiện tại không chính xác');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await authRepository.updatePassword(userId, newHash);

  await auditService.recordAudit({
    userId: userRecord.UserID,
    action: 'CHANGE_PASSWORD',
    entityName: 'Users',
    entityId: userRecord.UserID,
    newValues: { Username: userRecord.Username, Changed: true },
    req,
  });

  return { changed: true };
}

function assertDevMode() {
  if (config.nodeEnv !== 'development') {
    throw new AppError(403, 'Tính năng Quick Switch Role chỉ khả dụng ở môi trường development');
  }
}

async function getDevDemoRoles() {
  assertDevMode();
  const accounts = await authRepository.findDemoAccounts();
  return {
    devMode: true,
    roles: accounts,
  };
}

async function switchRoleDev({ username, role }, req) {
  assertDevMode();
  const user = await authRepository.findDemoAccountForSwitch({ username, role });
  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản demo phù hợp');
  }
  if (user.Status === 'LOCKED') {
    throw new AppError(403, `Tài khoản demo "${user.Username}" đang bị khóa`);
  }

  const token = signToken(user);

  await auditService.recordAudit({
    userId: user.UserID,
    action: 'DEV_SWITCH_ROLE',
    entityName: 'Users',
    entityId: user.UserID,
    newValues: { Username: user.Username, Role: user.Role, Method: 'QUICK_SWITCH_DEV' },
    req,
  });

  return { token, user, devMode: true };
}

module.exports = {
  login,
  changePassword,
  getDevDemoRoles,
  switchRoleDev,
};
