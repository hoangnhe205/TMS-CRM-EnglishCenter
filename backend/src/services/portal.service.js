const crypto = require('crypto');
const config = require('../config/env');
const AppError = require('../utils/appError');
const portalRepo = require('../repositories/portal.repository');
const auditService = require('./audit.service');

function signWebhookPayload(transactionCode, invoiceId, amount) {
  const payload = `${transactionCode}|${invoiceId}|${amount}`;
  return crypto.createHmac('sha256', config.jwtSecret).update(payload).digest('hex');
}

function verifyWebhookSignature(transactionCode, invoiceId, amount, signature) {
  if (!signature || typeof signature !== 'string') return false;
  const expected = signWebhookPayload(transactionCode, invoiceId, amount);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getMonday(base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

async function getAuthorizedChildren(actor) {
  if (actor.Role === 'STUDENT') {
    const sid = actor.StudentProfile?.StudentID;
    if (!sid) {
      throw new AppError(403, 'Tài khoản chưa liên kết hồ sơ Học viên (Students)');
    }
    const student = await portalRepo.findStudentBasic(sid);
    return student ? [{ ...student, Relationship: 'SELF', IsPrimary: true }] : [];
  }

  if (actor.Role === 'PARENT') {
    const links = await portalRepo.findParentChildren(actor.UserID);
    return links.map((l) => ({
      ...l.Student,
      Relationship: l.Relationship,
      IsPrimary: l.IsPrimary,
    }));
  }

  throw new AppError(403, 'Chỉ tài khoản STUDENT hoặc PARENT được truy cập cổng này');
}

async function resolveAuthorizedStudent(actor, requestedStudentId) {
  const children = await getAuthorizedChildren(actor);
  if (children.length === 0) {
    throw new AppError(403, 'Không tìm thấy hồ sơ học viên liên kết với tài khoản này');
  }

  if (requestedStudentId && /^\d+$/.test(String(requestedStudentId))) {
    const match = children.find((c) => BigInt(c.StudentID) === BigInt(requestedStudentId));
    if (!match) {
      throw new AppError(
        403,
        'Bạn chỉ được phép xem dữ liệu của học viên có liên kết trong Student_Parents'
      );
    }
    return match;
  }

  return children[0];
}

// ===== UC 4.2.22: Weekly Schedule =====
async function getWeeklySchedules(actor, { studentId, weekStart }) {
  const student = await resolveAuthorizedStudent(actor, studentId);
  const start = weekStart ? getMonday(new Date(`${weekStart}T00:00:00`)) : getMonday(new Date());
  const end = new Date(start.getTime());
  end.setDate(end.getDate() + 7);

  const schedules = await portalRepo.findStudentSchedules({
    studentId: student.StudentID,
    weekStart: start,
    weekEnd: end,
  });

  return {
    student,
    weekRange: {
      start: start.toISOString(),
      end: new Date(end.getTime() - 1).toISOString(),
    },
    items: schedules.map((s) => ({
      ScheduleID: s.ScheduleID,
      ClassCode: s.Class.ClassCode,
      CourseName: s.Class.Course.CourseName,
      RoomName: s.Room?.RoomName || 'Online',
      Location: s.Room?.Location || '',
      TeacherName: s.Teacher?.User?.FullName || 'GV',
      StartAt: s.StartAt,
      EndAt: s.EndAt,
      SessionType: s.SessionType,
      Status: s.Status,
      myAttendance: s.Attendances[0] || null,
    })),
  };
}

// ===== UC 4.2.23: Scores & Attendance =====
async function getAcademicRecord(actor, { studentId }) {
  const student = await resolveAuthorizedStudent(actor, studentId);
  const { scores, attendances } = await portalRepo.findStudentAcademics(student.StudentID);

  const mappedScores = scores.map((s) => ({
    ScoreID: s.ScoreID,
    ClassCode: s.Class.ClassCode,
    CourseName: s.Class.Course.CourseName,
    AssessmentType: s.AssessmentType,
    AssessmentName: s.AssessmentName,
    ScoreValue: Number(s.ScoreValue),
    ExamDate: s.ExamDate,
    Comment: s.Comment,
    GradedBy: s.Grader?.User?.FullName || 'GV',
  }));

  const averageScore =
    mappedScores.length > 0
      ? round1(mappedScores.reduce((sum, s) => sum + s.ScoreValue, 0) / mappedScores.length)
      : null;

  const breakdown = { PRESENT: 0, LATE: 0, EXCUSED: 0, ABSENT: 0 };
  for (const a of attendances) {
    breakdown[a.Status] = (breakdown[a.Status] || 0) + 1;
  }
  const totalAttendance = attendances.length;
  const attendanceRate =
    totalAttendance > 0
      ? round1(((breakdown.PRESENT + breakdown.LATE) / totalAttendance) * 100)
      : 100;

  return {
    student,
    summary: {
      averageScore,
      scoresCount: mappedScores.length,
      attendanceRate,
      totalAttendance,
      breakdown,
    },
    scores: mappedScores,
    attendances: attendances.map((a) => ({
      AttendanceID: a.AttendanceID,
      Status: a.Status,
      Note: a.Note,
      MarkedAt: a.MarkedAt,
      ClassCode: a.Schedule.Class.ClassCode,
      CourseName: a.Schedule.Class.Course.CourseName,
      StartAt: a.Schedule.StartAt,
      RoomName: a.Schedule.Room?.RoomName || 'Online',
    })),
  };
}

// ===== UC 4.2.24: Online Tuition & Signed Webhook =====
async function getInvoices(actor, { studentId }) {
  const student = await resolveAuthorizedStudent(actor, studentId);
  const rows = await portalRepo.findStudentInvoices(student.StudentID);

  let totalDebt = 0;
  let totalPaid = 0;

  const items = rows.map((inv) => {
    const totalAmount = Number(inv.TotalAmount);
    const paidAmount = inv.Payments
      .filter((p) => p.Status === 'SUCCESS')
      .reduce((s, p) => s + Number(p.Amount), 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);
    if (!['REFUNDED', 'CANCELLED'].includes(inv.Status)) {
      totalDebt += remainingAmount;
      totalPaid += paidAmount;
    }
    return {
      InvoiceID: inv.InvoiceID,
      CourseCode: inv.Course.CourseCode,
      CourseName: inv.Course.CourseName,
      GrossAmount: Number(inv.GrossAmount),
      DiscountAmount: Number(inv.DiscountAmount),
      PromoCode: inv.PromoCode,
      TotalAmount: totalAmount,
      paidAmount,
      remainingAmount,
      DueDate: inv.DueDate,
      Status: inv.Status,
      Payments: inv.Payments.map((p) => ({
        PaymentID: p.PaymentID,
        Amount: Number(p.Amount),
        Method: p.Method,
        TransactionCode: p.TransactionCode,
        Status: p.Status,
        PaidAt: p.PaidAt,
        CreatedAt: p.CreatedAt,
      })),
    };
  });

  return {
    student,
    summary: { totalPaid, totalDebt },
    items,
  };
}

async function initiateOnlinePayment(actor, { studentId, InvoiceID, Amount, Method = 'VIETQR' }) {
  const student = await resolveAuthorizedStudent(actor, studentId);
  const inv = await portalRepo.findInvoiceById(InvoiceID);
  if (!inv) throw new AppError(404, 'Không tìm thấy hóa đơn');
  if (BigInt(inv.StudentID) !== BigInt(student.StudentID)) {
    throw new AppError(403, 'Hóa đơn này không thuộc học viên đang chọn');
  }
  if (['PAID', 'REFUNDED', 'CANCELLED'].includes(inv.Status)) {
    throw new AppError(400, `Hóa đơn đang ở trạng thái ${inv.Status}, không thể thanh toán thêm`);
  }

  const totalAmount = Number(inv.TotalAmount);
  const alreadyPaid = inv.Payments.reduce((s, p) => s + Number(p.Amount), 0);
  const remaining = Math.max(0, totalAmount - alreadyPaid);
  const payAmount = Amount !== undefined && Amount !== null ? Math.round(Number(Amount)) : remaining;

  if (payAmount <= 0 || payAmount > remaining) {
    throw new AppError(400, `Số tiền thanh toán phải từ 1đ đến ${remaining.toLocaleString('vi-VN')}đ`);
  }

  const txCode = `${Method}-${inv.InvoiceID}-${Date.now()}`;
  const payment = await portalRepo.createPendingPayment({
    InvoiceID: inv.InvoiceID,
    CommissionID: null,
    Amount: payAmount,
    Method,
    TransactionCode: txCode,
    Status: 'PENDING',
    ConfirmedBy: null,
    PaidAt: null,
  });

  const rawCfg = await portalRepo.getSettingValue('VIETQR_CONFIG', '{}');
  let bankCfg = { bankCode: 'VCB', accountNo: '0123456789', accountName: 'APEX ENGLISH CENTER' };
  try {
    bankCfg = { ...bankCfg, ...JSON.parse(rawCfg) };
  } catch {
    // keep defaults
  }

  const addInfo = `TMS HD${inv.InvoiceID} ${txCode}`;
  const signature = signWebhookPayload(txCode, Number(inv.InvoiceID), payAmount);

  return {
    payment: { ...payment, Amount: Number(payment.Amount) },
    vietqr: {
      bankCode: bankCfg.bankCode,
      accountNo: bankCfg.accountNo,
      accountName: bankCfg.accountName,
      addInfo,
      amount: payAmount,
      qrImageUrl: `https://img.vietqr.io/image/${encodeURIComponent(bankCfg.bankCode)}-${encodeURIComponent(
        bankCfg.accountNo
      )}-compact2.png?amount=${payAmount}&addInfo=${encodeURIComponent(addInfo)}&accountName=${encodeURIComponent(
        bankCfg.accountName
      )}`,
    },
    webhookPayload: {
      TransactionCode: txCode,
      InvoiceID: Number(inv.InvoiceID),
      Amount: payAmount,
      Result: 'SUCCESS',
      Signature: signature,
    },
  };
}

async function handlePaymentWebhook({ TransactionCode, InvoiceID, Amount, Result, Signature }, req) {
  const numericAmount = Math.round(Number(Amount));
  if (!verifyWebhookSignature(TransactionCode, Number(InvoiceID), numericAmount, Signature)) {
    throw new AppError(401, 'Chữ ký xác thực Webhook (HMAC-SHA256) không hợp lệ!');
  }

  const payment = await portalRepo.findPaymentByTxCode(TransactionCode);
  if (!payment) throw new AppError(404, 'Không tìm thấy giao dịch tương ứng TransactionCode');
  if (BigInt(payment.InvoiceID) !== BigInt(InvoiceID)) {
    throw new AppError(400, 'InvoiceID không khớp với giao dịch');
  }
  if (payment.Status === 'SUCCESS') {
    return {
      idempotent: true,
      payment: { ...payment, Amount: Number(payment.Amount) },
      invoiceStatus: payment.Invoice.Status,
    };
  }

  if (Result === 'FAILED') {
    const failed = await portalRepo.markPaymentFailed(payment.PaymentID);
    await auditService.recordAudit({
      userId: null,
      action: 'PAYMENT_WEBHOOK_FAILED',
      entityName: 'Payments',
      entityId: payment.PaymentID,
      newValues: { TransactionCode, InvoiceID, Result },
      req,
    });
    return {
      payment: { ...failed, Amount: Number(failed.Amount) },
      invoiceStatus: payment.Invoice.Status,
    };
  }

  const inv = payment.Invoice;
  const totalAmount = Number(inv.TotalAmount);
  const previousPaid = inv.Payments.reduce((s, p) => s + Number(p.Amount), 0);
  const newPaid = previousPaid + Number(payment.Amount);
  const nextInvoiceStatus = newPaid >= totalAmount ? 'PAID' : 'PARTIAL';

  const accountants = await portalRepo.findUsersByRole('ACCOUNTANT');
  const notifyRows = [];

  if (inv.Student.UserID) {
    notifyRows.push({
      UserID: inv.Student.UserID,
      Channel: 'ZALO_ZNS',
      Title: `Thanh toán trực tuyến thành công HĐ #${inv.InvoiceID}`,
      Message: `Đã nhận ${Number(payment.Amount).toLocaleString('vi-VN')} VNĐ qua ${payment.Method} (Mã: ${TransactionCode}). Trạng thái HĐ: ${nextInvoiceStatus}.`,
      RelatedEntity: 'Invoices',
      RelatedID: inv.InvoiceID,
      Status: 'SENT',
      IsRead: false,
    });
  }
  for (const link of inv.Student.ParentLinks) {
    notifyRows.push({
      UserID: link.ParentUserID,
      Channel: 'ZALO_ZNS',
      Title: `Xác nhận học phí — ${inv.Student.FullName}`,
      Message: `Đã ghi nhận ${Number(payment.Amount).toLocaleString('vi-VN')} VNĐ cho khóa ${inv.Course.CourseName} (${nextInvoiceStatus}).`,
      RelatedEntity: 'Invoices',
      RelatedID: inv.InvoiceID,
      Status: 'SENT',
      IsRead: false,
    });
  }
  for (const acc of accountants) {
    notifyRows.push({
      UserID: acc.UserID,
      Channel: 'IN_APP',
      Title: `Webhook thanh toán HĐ #${inv.InvoiceID}`,
      Message: `Giao dịch ${TransactionCode} (${Number(payment.Amount).toLocaleString('vi-VN')} VNĐ) đã tự động gạch nợ → ${nextInvoiceStatus}.`,
      RelatedEntity: 'Invoices',
      RelatedID: inv.InvoiceID,
      Status: 'SENT',
      IsRead: false,
    });
  }

  const updated = await portalRepo.processWebhookSuccessTx({
    paymentId: payment.PaymentID,
    invoiceId: inv.InvoiceID,
    nextInvoiceStatus,
    notifications: notifyRows,
  });

  await auditService.recordAudit({
    userId: null,
    action: 'PAYMENT_WEBHOOK_SUCCESS',
    entityName: 'Invoices',
    entityId: inv.InvoiceID,
    oldValues: { Status: inv.Status, PaidAmount: previousPaid },
    newValues: { Status: nextInvoiceStatus, TransactionCode, Amount: Number(payment.Amount), PaidAmount: newPaid },
    req,
  });

  return {
    payment: { ...updated.payment, Amount: Number(updated.payment.Amount) },
    invoiceStatus: updated.invoice.Status,
    paidAmount: newPaid,
    remainingAmount: Math.max(0, totalAmount - newPaid),
  };
}

// ===== UC 4.2.25: Student Requests =====
async function getRequestsOverview(actor, { studentId }) {
  const student = await resolveAuthorizedStudent(actor, studentId);
  const data = await portalRepo.findStudentRequestsData(student.StudentID);
  return { student, ...data };
}

async function createStudentRequest(actor, payload, req) {
  const student = await resolveAuthorizedStudent(actor, payload.studentId);
  if (payload.RequestType === 'TRANSFER' && !payload.TargetClassID) {
    throw new AppError(400, 'Đơn chuyển lớp bắt buộc chọn lớp muốn chuyển đến (TargetClassID)');
  }

  const academicUsers = await portalRepo.findUsersByRole('ACADEMIC');
  const created = await portalRepo.createStudentRequestTx({
    data: {
      StudentID: student.StudentID,
      SubmittedBy: BigInt(actor.UserID),
      EnrollmentID: payload.EnrollmentID ? BigInt(payload.EnrollmentID) : null,
      RequestType: payload.RequestType,
      TargetClassID: payload.TargetClassID ? BigInt(payload.TargetClassID) : null,
      Reason: payload.Reason.trim(),
      EffectiveDate: payload.EffectiveDate ? new Date(`${payload.EffectiveDate}T00:00:00.000Z`) : null,
      Status: 'PENDING',
    },
    academicUserIds: academicUsers.map((u) => u.UserID),
    studentName: student.FullName,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_STUDENT_REQUEST',
    entityName: 'Student_Requests',
    entityId: created.RequestID,
    newValues: {
      StudentID: student.StudentID,
      RequestType: created.RequestType,
      Reason: created.Reason,
    },
    req,
  });

  return created;
}

module.exports = {
  getAuthorizedChildren,
  getWeeklySchedules,
  getAcademicRecord,
  getInvoices,
  initiateOnlinePayment,
  handlePaymentWebhook,
  getRequestsOverview,
  createStudentRequest,
};
