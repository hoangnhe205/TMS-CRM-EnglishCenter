const { z } = require('zod');
const adminUsersService = require('../services/adminUsers.service');
const AppError = require('../utils/appError');

const USER_ROLES = [
  'ADMIN',
  'DIRECTOR',
  'SALES',
  'ACADEMIC',
  'TEACHER',
  'ACCOUNTANT',
  'STUDENT',
  'PARENT',
];

const createUserSchema = z.object({
  Username: z
    .string()
    .trim()
    .min(3, 'Username tối thiểu 3 ký tự')
    .max(100)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username chỉ được gồm chữ cái, số, dấu chấm, gạch dưới, gạch nối'),
  Password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  FullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(150),
  Email: z.string().trim().email('Email không hợp lệ').max(150),
  Phone: z.string().trim().max(20).optional().nullable(),
  Role: z.enum(USER_ROLES),
  Specialization: z.string().trim().max(255).optional(),
  HourlyRate: z.coerce.number().min(0, 'Đơn giá giờ dạy phải >= 0').optional(),
});

const updateUserSchema = z.object({
  FullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(150).optional(),
  Email: z.string().trim().email('Email không hợp lệ').max(150).optional(),
  Phone: z.string().trim().max(20).optional().nullable(),
  Role: z.enum(USER_ROLES).optional(),
  Password: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 6, 'Mật khẩu mới phải tối thiểu 6 ký tự'),
  Specialization: z.string().trim().max(255).optional(),
  HourlyRate: z.coerce.number().min(0, 'Đơn giá giờ dạy phải >= 0').optional(),
});

const statusSchema = z.object({
  Status: z.enum(['ACTIVE', 'LOCKED']),
});

function parseIdParam(id) {
  if (!/^\d+$/.test(String(id))) {
    throw new AppError(400, 'ID người dùng không hợp lệ');
  }
  return id;
}

async function listUsers(req, res, next) {
  try {
    const data = await adminUsersService.listUsers(req.query);
    res.status(200).json({
      success: true,
      message: 'Lấy danh sách người dùng thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const parsed = createUserSchema.parse(req.body);
    const user = await adminUsersService.createUser(parsed, req.user, req);
    res.status(201).json({
      success: true,
      message: 'Tạo tài khoản người dùng thành công',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const id = parseIdParam(req.params.id);
    const parsed = updateUserSchema.parse(req.body);
    const user = await adminUsersService.updateUser(id, parsed, req.user, req);
    res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin người dùng thành công',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const id = parseIdParam(req.params.id);
    const { Status } = statusSchema.parse(req.body);
    const user = await adminUsersService.changeUserStatus(id, Status, req.user, req);
    res.status(200).json({
      success: true,
      message: Status === 'LOCKED' ? 'Đã khóa tài khoản người dùng' : 'Đã mở khóa tài khoản người dùng',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  updateStatus,
};
