const { z } = require('zod');
const accountantService = require('../services/accountant.service');
const AppError = require('../utils/appError');

const confirmPaymentSchema = z.object({
  Amount: z.coerce.number().positive('Số tiền phải > 0'),
  Method: z.enum(['CASH', 'BANK_TRANSFER', 'VIETQR', 'VNPAY', 'MOMO']),
  TransactionCode: z.string().trim().max(100).optional().nullable(),
});

const createRefundSchema = z.object({
  InvoiceID: z.coerce.number().int().positive(),
  RequestedAmount: z.coerce.number().min(0).optional(),
  Reason: z.string().trim().min(5, 'Vui lòng nhập lý do hoàn phí'),
});

const processRefundSchema = z.object({
  Decision: z.enum(['APPROVED', 'REJECTED', 'PROCESSED']),
  ApprovedAmount: z.coerce.number().min(0).optional().nullable(),
  ProcessNote: z.string().optional().nullable(),
});

const generatePayrollSchema = z.object({
  PeriodMonth: z.string().regex(/^\d{4}-\d{2}$/, 'PeriodMonth dạng YYYY-MM').optional(),
  TeacherID: z.coerce.number().int().positive().optional().nullable(),
});

const adjustSchema = z.object({
  AdjustmentAmount: z.coerce.number(),
  AdjustmentReason: z.string().max(500).optional().nullable(),
});

const generateCommissionSchema = z.object({
  PeriodMonth: z.string().regex(/^\d{4}-\d{2}$/, 'PeriodMonth dạng YYYY-MM').optional(),
  SalesID: z.coerce.number().int().positive().optional().nullable(),
  CommissionRate: z.coerce.number().min(0).max(100).optional(),
});

function parseId(val) {
  if (!/^\d+$/.test(String(val))) throw new AppError(400, 'ID không hợp lệ');
  return val;
}

// Invoices
async function listInvoices(req, res, next) {
  try {
    const data = await accountantService.listInvoices(req.query);
    res.json({ success: true, message: 'Lấy danh sách hóa đơn & công nợ thành công', data });
  } catch (e) { next(e); }
}

async function confirmPayment(req, res, next) {
  try {
    const data = await accountantService.confirmPayment(
      parseId(req.params.invoiceId),
      confirmPaymentSchema.parse(req.body),
      req.user,
      req
    );
    res.status(201).json({ success: true, message: 'Xác nhận thu phí thành công', data });
  } catch (e) { next(e); }
}

// Refunds
async function listRefunds(req, res, next) {
  try {
    const items = await accountantService.listRefunds({ status: req.query.status || undefined });
    res.json({ success: true, message: 'Lấy danh sách yêu cầu hoàn phí thành công', data: { items } });
  } catch (e) { next(e); }
}

async function previewRefund(req, res, next) {
  try {
    const data = await accountantService.previewRefund(parseId(req.query.invoiceId));
    res.json({ success: true, message: 'Tính toán dự kiến hoàn phí thành công', data });
  } catch (e) { next(e); }
}

async function createRefund(req, res, next) {
  try {
    const refund = await accountantService.createRefundRequest(createRefundSchema.parse(req.body), req.user, req);
    res.status(201).json({ success: true, message: 'Tạo yêu cầu hoàn phí thành công', data: { refund } });
  } catch (e) { next(e); }
}

async function processRefund(req, res, next) {
  try {
    const refund = await accountantService.processRefund(
      parseId(req.params.id),
      processRefundSchema.parse(req.body),
      req.user,
      req
    );
    res.json({ success: true, message: 'Đã xử lý yêu cầu hoàn phí', data: { refund } });
  } catch (e) { next(e); }
}

// Payroll
async function getPayroll(req, res, next) {
  try {
    const data = await accountantService.getPayrollOverview({ periodMonth: req.query.periodMonth });
    res.json({ success: true, message: 'Lấy dữ liệu bảng lương thành công', data });
  } catch (e) { next(e); }
}

async function generatePayroll(req, res, next) {
  try {
    const data = await accountantService.generatePayrolls(generatePayrollSchema.parse(req.body || {}), req.user, req);
    res.status(201).json({ success: true, message: `Đã tính ${data.created.length} bảng lương`, data });
  } catch (e) { next(e); }
}

async function getPayslip(req, res, next) {
  try {
    const data = await accountantService.getPayslipData(parseId(req.params.id));
    res.json({ success: true, message: 'Lấy phiếu lương điện tử thành công', data });
  } catch (e) { next(e); }
}

async function adjustPayroll(req, res, next) {
  try {
    const payroll = await accountantService.adjustPayroll(parseId(req.params.id), adjustSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Đã cập nhật điều chỉnh bảng lương', data: { payroll } });
  } catch (e) { next(e); }
}

async function submitPayroll(req, res, next) {
  try {
    const payroll = await accountantService.submitPayroll(parseId(req.params.id), req.user, req);
    res.json({ success: true, message: 'Đã trình duyệt bảng lương sang Ban Giám đốc', data: { payroll } });
  } catch (e) { next(e); }
}

async function markPayrollPaid(req, res, next) {
  try {
    const payroll = await accountantService.markPayrollPaid(parseId(req.params.id), req.user, req);
    res.json({ success: true, message: 'Đã xác nhận chi trả & phát hành phiếu lương điện tử', data: { payroll } });
  } catch (e) { next(e); }
}

// Commissions
async function getCommissions(req, res, next) {
  try {
    const data = await accountantService.getCommissionsOverview({ periodMonth: req.query.periodMonth });
    res.json({ success: true, message: 'Lấy dữ liệu hoa hồng tuyển sinh thành công', data });
  } catch (e) { next(e); }
}

async function generateCommissions(req, res, next) {
  try {
    const data = await accountantService.generateCommissions(generateCommissionSchema.parse(req.body || {}), req.user, req);
    res.status(201).json({ success: true, message: `Đã chốt ${data.created.length} bảng hoa hồng`, data });
  } catch (e) { next(e); }
}

async function adjustCommission(req, res, next) {
  try {
    const commission = await accountantService.adjustCommission(parseId(req.params.id), adjustSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Đã cập nhật điều chỉnh hoa hồng', data: { commission } });
  } catch (e) { next(e); }
}

async function submitCommission(req, res, next) {
  try {
    const commission = await accountantService.submitCommission(parseId(req.params.id), req.user, req);
    res.json({ success: true, message: 'Đã trình duyệt hoa hồng sang Ban Giám đốc', data: { commission } });
  } catch (e) { next(e); }
}

async function markCommissionPaid(req, res, next) {
  try {
    const commission = await accountantService.markCommissionPaid(parseId(req.params.id), req.user, req);
    res.json({ success: true, message: 'Đã xác nhận chi trả hoa hồng tuyển sinh', data: { commission } });
  } catch (e) { next(e); }
}

module.exports = {
  listInvoices,
  confirmPayment,
  listRefunds,
  previewRefund,
  createRefund,
  processRefund,
  getPayroll,
  generatePayroll,
  getPayslip,
  adjustPayroll,
  submitPayroll,
  markPayrollPaid,
  getCommissions,
  generateCommissions,
  adjustCommission,
  submitCommission,
  markCommissionPaid,
};
