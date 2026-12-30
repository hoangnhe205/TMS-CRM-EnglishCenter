const { z } = require('zod');
const portalService = require('../services/portal.service');

const initiatePaymentSchema = z.object({
  studentId: z.coerce.number().int().positive().optional(),
  InvoiceID: z.coerce.number().int().positive(),
  Amount: z.coerce.number().positive().optional(),
  Method: z.enum(['VIETQR', 'VNPAY', 'MOMO']).optional(),
});

const webhookSchema = z.object({
  TransactionCode: z.string().min(1),
  InvoiceID: z.coerce.number().int().positive(),
  Amount: z.coerce.number().positive(),
  Result: z.enum(['SUCCESS', 'FAILED']),
  Signature: z.string().min(1),
});

const createRequestSchema = z.object({
  studentId: z.coerce.number().int().positive().optional(),
  EnrollmentID: z.coerce.number().int().positive().optional().nullable(),
  RequestType: z.enum(['PAUSE', 'TRANSFER', 'COMPLAINT', 'OTHER']),
  TargetClassID: z.coerce.number().int().positive().optional().nullable(),
  Reason: z.string().trim().min(5, 'Vui lòng nhập lý do tối thiểu 5 ký tự'),
  EffectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal('')),
});

async function getChildren(req, res, next) {
  try {
    const items = await portalService.getAuthorizedChildren(req.user);
    res.json({ success: true, message: 'Lấy danh sách học viên liên kết thành công', data: { items } });
  } catch (e) { next(e); }
}

async function getSchedules(req, res, next) {
  try {
    const data = await portalService.getWeeklySchedules(req.user, req.query);
    res.json({ success: true, message: 'Lấy lịch học tuần thành công', data });
  } catch (e) { next(e); }
}

async function getAcademics(req, res, next) {
  try {
    const data = await portalService.getAcademicRecord(req.user, req.query);
    res.json({ success: true, message: 'Lấy kết quả học tập & chuyên cần thành công', data });
  } catch (e) { next(e); }
}

async function getInvoices(req, res, next) {
  try {
    const data = await portalService.getInvoices(req.user, req.query);
    res.json({ success: true, message: 'Lấy danh sách hóa đơn học phí thành công', data });
  } catch (e) { next(e); }
}

async function initiatePayment(req, res, next) {
  try {
    const data = await portalService.initiateOnlinePayment(req.user, initiatePaymentSchema.parse(req.body));
    res.status(201).json({ success: true, message: 'Tạo mã thanh toán VietQR/VNPay thành công', data });
  } catch (e) { next(e); }
}

async function paymentWebhook(req, res, next) {
  try {
    const data = await portalService.handlePaymentWebhook(webhookSchema.parse(req.body), req);
    res.json({
      success: true,
      message:
        req.body.Result === 'SUCCESS'
          ? `Webhook thanh toán thành công — Hóa đơn cập nhật: ${data.invoiceStatus}`
          : 'Webhook đã ghi nhận giao dịch thất bại',
      data,
    });
  } catch (e) { next(e); }
}

async function getRequests(req, res, next) {
  try {
    const data = await portalService.getRequestsOverview(req.user, req.query);
    res.json({ success: true, message: 'Lấy danh sách đơn từ thành công', data });
  } catch (e) { next(e); }
}

async function createRequest(req, res, next) {
  try {
    const parsed = createRequestSchema.parse(req.body);
    const request = await portalService.createStudentRequest(
      req.user,
      { ...parsed, EffectiveDate: parsed.EffectiveDate || null },
      req
    );
    res.status(201).json({ success: true, message: 'Đã gửi đơn trực tuyến đến Giáo vụ', data: { request } });
  } catch (e) { next(e); }
}

module.exports = {
  getChildren,
  getSchedules,
  getAcademics,
  getInvoices,
  initiatePayment,
  paymentWebhook,
  getRequests,
  createRequest,
};
