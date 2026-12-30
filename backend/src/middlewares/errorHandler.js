const { ZodError } = require('zod');
const config = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Lỗi hệ thống nội bộ';
  let details = err.details || undefined;

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Dữ liệu đầu vào không hợp lệ';
    details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
  } else if (err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      statusCode = 409;
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : err.meta?.target || 'trường dữ liệu';
      message = `Dữ liệu bị trùng lặp (${target})`;
    } else if (err.code === 'P2025') {
      statusCode = 404;
      message = 'Không tìm thấy bản ghi yêu cầu';
    }
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Token xác thực không hợp lệ';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại';
  }

  const payload = {
    success: false,
    message,
  };

  if (details) {
    payload.details = details;
  }

  if (config.nodeEnv === 'development' && statusCode >= 500) {
    payload.error = {
      name: err.name,
      code: err.code,
    };
  }

  if (statusCode >= 500) {
    console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
  } else if (config.nodeEnv === 'development') {
    console.warn(`[API ${statusCode}] ${req.method} ${req.originalUrl}: ${message}`);
  }

  res.status(statusCode).json(payload);
}

module.exports = errorHandler;
