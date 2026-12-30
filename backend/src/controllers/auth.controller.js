const { z } = require('zod');
const authService = require('../services/auth.service');

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Vui lòng nhập tên đăng nhập hoặc email').optional(),
  username: z.string().trim().min(1, 'Vui lòng nhập tên đăng nhập').optional(),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
}).refine((data) => Boolean(data.identifier || data.username), {
  message: 'Vui lòng nhập tên đăng nhập hoặc email',
  path: ['identifier'],
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự'),
});

const switchRoleSchema = z.object({
  username: z.string().trim().min(1).optional(),
  role: z
    .enum(['ADMIN', 'DIRECTOR', 'SALES', 'ACADEMIC', 'TEACHER', 'ACCOUNTANT', 'STUDENT', 'PARENT'])
    .optional(),
}).refine((data) => Boolean(data.username || data.role), {
  message: 'Vui lòng cung cấp username hoặc role',
});

async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);
    const identifier = parsed.identifier || parsed.username;
    const data = await authService.login({ identifier, password: parsed.password }, req);
    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.status(200).json({
    success: true,
    message: 'Lấy thông tin tài khoản hiện tại thành công',
    data: {
      user: req.user,
    },
  });
}

async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    await authService.changePassword(req.user.UserID, parsed, req);
    res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công',
    });
  } catch (err) {
    next(err);
  }
}

async function getDevRoles(req, res, next) {
  try {
    const data = await authService.getDevDemoRoles();
    res.status(200).json({
      success: true,
      message: 'Lấy danh sách tài khoản Quick Switch Role (dev) thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function switchRoleDev(req, res, next) {
  try {
    const parsed = switchRoleSchema.parse(req.body);
    const data = await authService.switchRoleDev(parsed, req);
    res.status(200).json({
      success: true,
      message: `Đã chuyển nhanh sang tài khoản ${data.user.Username} (${data.user.Role})`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  me,
  changePassword,
  getDevRoles,
  switchRoleDev,
};
