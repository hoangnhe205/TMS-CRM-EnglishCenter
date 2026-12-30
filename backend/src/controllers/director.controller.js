const { z } = require('zod');
const directorService = require('../services/director.service');
const AppError = require('../utils/appError');

const reviewSchema = z.object({
  Decision: z.enum(['APPROVED', 'REJECTED']),
  Note: z.string().max(500).optional().nullable(),
});

function parseId(val) {
  if (!/^\d+$/.test(String(val))) throw new AppError(400, 'ID không hợp lệ');
  return val;
}

async function getDashboard(req, res, next) {
  try {
    const data = await directorService.getDirectorDashboard({
      months: req.query.months,
    });
    res.status(200).json({
      success: true,
      message: 'Lấy dữ liệu Dashboard Ban Giám đốc thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function getApprovals(req, res, next) {
  try {
    const data = await directorService.getApprovalsOverview({
      status: req.query.status || undefined,
    });
    res.json({
      success: true,
      message: 'Lấy danh sách bảng lương & hoa hồng cần duyệt thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function reviewPayroll(req, res, next) {
  try {
    const parsed = reviewSchema.parse(req.body);
    const payroll = await directorService.reviewPayroll(
      parseId(req.params.id),
      parsed,
      req.user,
      req
    );
    res.json({
      success: true,
      message: parsed.Decision === 'APPROVED' ? 'Đã phê duyệt bảng lương giảng dạy' : 'Đã từ chối bảng lương',
      data: { payroll },
    });
  } catch (err) {
    next(err);
  }
}

async function getPayslip(req, res, next) {
  try {
    const data = await directorService.getPayrollPayslip(parseId(req.params.id));
    res.json({
      success: true,
      message: 'Lấy phiếu lương điện tử thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function reviewCommission(req, res, next) {
  try {
    const parsed = reviewSchema.parse(req.body);
    const commission = await directorService.reviewCommission(
      parseId(req.params.id),
      parsed,
      req.user,
      req
    );
    res.json({
      success: true,
      message: parsed.Decision === 'APPROVED' ? 'Đã phê duyệt hoa hồng tuyển sinh' : 'Đã từ chối hoa hồng',
      data: { commission },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getApprovals,
  reviewPayroll,
  getPayslip,
  reviewCommission,
};
