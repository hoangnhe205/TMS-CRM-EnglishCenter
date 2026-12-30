const { z } = require('zod');
const salesService = require('../services/sales.service');
const AppError = require('../utils/appError');

const LEAD_SOURCES = ['FACEBOOK', 'ZALO', 'WEBSITE', 'WALK_IN', 'REFERRAL', 'OTHER'];
const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const INTERACTION_TYPES = ['CALL', 'MESSAGE', 'MEETING', 'EMAIL'];

const createLeadSchema = z.object({
  FullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(150),
  Phone: z
    .string()
    .trim()
    .min(8, 'Số điện thoại không hợp lệ (tối thiểu 8 ký tự)')
    .max(20),
  Email: z.string().trim().email('Email không hợp lệ').max(150).optional().nullable().or(z.literal('')),
  Source: z.enum(LEAD_SOURCES),
  SalesID: z.union([z.number(), z.string()]).optional().nullable(),
});

const updateLeadSchema = z.object({
  FullName: z.string().trim().min(2).max(150).optional(),
  Phone: z.string().trim().min(8).max(20).optional(),
  Email: z.string().trim().email('Email không hợp lệ').max(150).optional().nullable().or(z.literal('')),
  Source: z.enum(LEAD_SOURCES).optional(),
  SalesID: z.union([z.number(), z.string()]).optional().nullable(),
});

const statusSchema = z.object({
  Status: z.enum(LEAD_STATUSES),
});

const interactionSchema = z.object({
  InteractionType: z.enum(INTERACTION_TYPES),
  Content: z.string().trim().min(2, 'Vui lòng nhập nội dung tương tác'),
  InteractionAt: z.string().optional().nullable(),
  NextFollowUpAt: z.string().optional().nullable(),
});

const registerCourseSchema = z.object({
  CourseID: z.coerce.number().int().positive('Vui lòng chọn khóa học'),
  FullName: z.string().trim().min(2).max(150).optional(),
  Phone: z.string().trim().min(8).max(20).optional(),
  DateOfBirth: z.string().optional().nullable().or(z.literal('')),
  GuardianPhone: z.string().trim().max(20).optional().nullable().or(z.literal('')),
  PromoCode: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  DiscountAmount: z.coerce.number().min(0).optional().nullable(),
  DueDate: z.string().optional().nullable().or(z.literal('')),
});

function parseId(id) {
  if (!/^\d+$/.test(String(id))) {
    throw new AppError(400, 'ID không hợp lệ');
  }
  return id;
}

async function checkPhone(req, res, next) {
  try {
    const data = await salesService.checkDuplicatePhone(
      req.query.phone,
      req.query.excludeLeadId && /^\d+$/.test(String(req.query.excludeLeadId))
        ? req.query.excludeLeadId
        : null
    );
    res.status(200).json({
      success: true,
      message: data.duplicate
        ? 'Phát hiện số điện thoại trùng lặp trong hệ thống'
        : 'Số điện thoại hợp lệ, chưa tồn tại',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function listLeads(req, res, next) {
  try {
    const data = await salesService.listLeads(req.query, req.user);
    res.status(200).json({
      success: true,
      message: 'Lấy danh sách Lead thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function createLead(req, res, next) {
  try {
    const parsed = createLeadSchema.parse(req.body);
    const lead = await salesService.createLead(
      {
        ...parsed,
        Email: parsed.Email || null,
      },
      req.user,
      req
    );
    res.status(201).json({
      success: true,
      message: 'Tạo Lead mới thành công',
      data: { lead },
    });
  } catch (err) {
    next(err);
  }
}

async function getLeadDetail(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const lead = await salesService.getLeadDetail(id);
    res.status(200).json({
      success: true,
      message: 'Lấy chi tiết Lead thành công',
      data: { lead },
    });
  } catch (err) {
    next(err);
  }
}

async function updateLead(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const parsed = updateLeadSchema.parse(req.body);
    const lead = await salesService.updateLead(
      id,
      {
        ...parsed,
        Email: parsed.Email === '' ? null : parsed.Email,
      },
      req.user,
      req
    );
    res.status(200).json({
      success: true,
      message: 'Cập nhật Lead thành công',
      data: { lead },
    });
  } catch (err) {
    next(err);
  }
}

async function updateLeadStatus(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const { Status } = statusSchema.parse(req.body);
    const lead = await salesService.updateLeadStatus(id, Status, req.user, req);
    res.status(200).json({
      success: true,
      message: `Đã chuyển trạng thái Lead sang ${Status}`,
      data: { lead },
    });
  } catch (err) {
    next(err);
  }
}

async function addInteraction(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const parsed = interactionSchema.parse(req.body);
    const result = await salesService.addInteraction(id, parsed, req.user, req);
    res.status(201).json({
      success: true,
      message: result.autoAdvanced
        ? 'Đã ghi nhận tương tác và tự động chuyển Lead sang CONTACTED'
        : 'Đã ghi nhận tương tác chăm sóc Lead',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function getCourses(req, res, next) {
  try {
    const data = await salesService.getCoursesAndPromos();
    res.status(200).json({
      success: true,
      message: 'Lấy danh mục khóa học và mã giảm giá thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function registerCourse(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const parsed = registerCourseSchema.parse(req.body);
    const data = await salesService.registerCourseFromLead(
      id,
      {
        ...parsed,
        DateOfBirth: parsed.DateOfBirth || null,
        GuardianPhone: parsed.GuardianPhone || null,
        PromoCode: parsed.PromoCode || null,
        DueDate: parsed.DueDate || null,
      },
      req.user,
      req
    );
    res.status(201).json({
      success: true,
      message: `Đăng ký khóa học thành công! Đã tạo Học viên #${data.student.StudentID} & Hóa đơn #${data.invoice.InvoiceID}`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyKpi(req, res, next) {
  try {
    const data = await salesService.getMyKpi({ month: req.query.month }, req.user);
    res.status(200).json({
      success: true,
      message: 'Lấy báo cáo KPI & hoa hồng cá nhân thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  checkPhone,
  listLeads,
  createLead,
  getLeadDetail,
  updateLead,
  updateLeadStatus,
  addInteraction,
  getCourses,
  registerCourse,
  getMyKpi,
};
