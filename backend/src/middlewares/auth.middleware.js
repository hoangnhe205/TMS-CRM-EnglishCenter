const jwt = require('jsonwebtoken');
const config = require('../config/env');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');

const SAFE_USER_AUTH_SELECT = {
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
    },
  },
  StudentProfile: {
    select: {
      StudentID: true,
      FullName: true,
      Status: true,
    },
  },
  ParentLinks: {
    select: {
      StudentParentID: true,
      Relationship: true,
      IsPrimary: true,
      Student: {
        select: {
          StudentID: true,
          FullName: true,
          Status: true,
        },
      },
    },
  },
};

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Vui lòng đăng nhập để tiếp tục (thiếu Bearer token)');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Token xác thực không được để trống');
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    if (!decoded || !decoded.userId) {
      throw new AppError(401, 'Token xác thực không hợp lệ');
    }

    const user = await prisma.user.findUnique({
      where: { UserID: BigInt(decoded.userId) },
      select: SAFE_USER_AUTH_SELECT,
    });

    if (!user) {
      throw new AppError(401, 'Tài khoản không còn tồn tại trong hệ thống');
    }

    if (user.Status === 'LOCKED') {
      throw new AppError(403, 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Vui lòng đăng nhập để tiếp tục'));
    }
    if (!allowedRoles.includes(req.user.Role)) {
      return next(
        new AppError(
          403,
          `Bạn không có quyền truy cập chức năng này (Yêu cầu: ${allowedRoles.join(', ')} | Vai trò hiện tại: ${req.user.Role})`
        )
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
  SAFE_USER_AUTH_SELECT,
};
