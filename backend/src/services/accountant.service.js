const AppError = require('../utils/appError');
const accountantRepo = require('../repositories/accountant.repository');
const auditService = require('./audit.service');

function getEndOfPeriod(periodMonth) {
  const [y, m] = periodMonth.split('-').map(Number);
  return new Date(y, m, 0, 23, 59, 59, 999);
}

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function mapPayroll(p) {
  return {
    ...p,
    TotalHours: Number(p.TotalHours),
    BaseAmount: Number(p.BaseAmount),
    AdjustmentAmount: Number(p.AdjustmentAmount),
    TotalAmount: Number(p.TotalAmount),
    Teacher: p.Teacher
      ? { ...p.Teacher, HourlyRate: Number(p.Teacher.HourlyRate) }
      : null,
    Details: (p.Details || []).map((d) => ({
      ...d,
      TeachingHours: Number(d.TeachingHours),
      AppliedHourlyRate: Number(d.AppliedHourlyRate),
      Amount: Number(d.Amount),
      Schedule: d.Schedule
        ? {
            ...d.Schedule,
            Class: {
              ...d.Schedule.Class,
              Course: {
                ...d.Schedule.Class.Course,
                RateFactor: Number(d.Schedule.Class.Course.RateFactor),
              },
            },
          }
        : null,
    })),
  };
}

function mapCommission(c) {
  return {
    ...c,
    QualifiedRevenue: Number(c.QualifiedRevenue),
    CommissionRate: Number(c.CommissionRate),
    BaseCommission: Number(c.BaseCommission),
    AdjustmentAmount: Number(c.AdjustmentAmount),
    TotalAmount: Number(c.TotalAmount),
    Payments: (c.Payments || []).map((p) => ({
      ...p,
      Amount: Number(p.Amount),
      Invoice: {
        ...p.Invoice,
        TotalAmount: Number(p.Invoice.TotalAmount),
      },
    })),
  };
}

// ===== UC 4.2.18: Invoices & Payment Confirmation =====
async function listInvoices({ search = '', status = '', overdueOnly = false } = {}) {
  const where = {};
  if (status) where.Status = status;
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { Student: { FullName: { contains: q } } },
      { Student: { Phone: { contains: q } } },
      { Course: { CourseCode: { contains: q } } },
      { Course: { CourseName: { contains: q } } },
    ];
  }

  const rows = await accountantRepo.findInvoices({ where });
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let totalReceivable = 0;
  let totalCollected = 0;
  let totalDebt = 0;
  let overdueCount = 0;

  let items = rows.map((inv) => {
    const grossAmount = Number(inv.GrossAmount);
    const discountAmount = Number(inv.DiscountAmount);
    const totalAmount = Number(inv.TotalAmount);
    const paidAmount = inv.Payments
      .filter((p) => p.Status === 'SUCCESS')
      .reduce((s, p) => s + Number(p.Amount), 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);

    const due = new Date(inv.DueDate);
    const dueLocal = new Date(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
    const daysOverdue =
      remainingAmount > 0 && ['UNPAID', 'PARTIAL'].includes(inv.Status)
        ? Math.max(0, Math.floor((todayStart.getTime() - dueLocal.getTime()) / 86400000))
        : 0;

    if (!['REFUNDED', 'CANCELLED'].includes(inv.Status)) {
      totalReceivable += totalAmount;
      totalCollected += paidAmount;
      totalDebt += remainingAmount;
      if (daysOverdue > 0) overdueCount += 1;
    }

    return {
      ...inv,
      GrossAmount: grossAmount,
      DiscountAmount: discountAmount,
      TotalAmount: totalAmount,
      paidAmount,
      remainingAmount,
      daysOverdue,
      Payments: inv.Payments.map((p) => ({ ...p, Amount: Number(p.Amount) })),
    };
  });

  if (overdueOnly === true || overdueOnly === 'true') {
    items = items.filter((i) => i.daysOverdue > 0);
  }

  return {
    items,
    summary: {
      totalInvoices: rows.length,
      totalReceivable,
      totalCollected,
      totalDebt,
      overdueCount,
    },
  };
}

async function confirmPayment(invoiceId, { Amount, Method, TransactionCode }, actor, req) {
  const invoice = await accountantRepo.findInvoiceForPayment(invoiceId);
  if (!invoice) throw new AppError(404, 'Không tìm thấy hóa đơn');
  if (['PAID', 'REFUNDED', 'CANCELLED'].includes(invoice.Status)) {
    throw new AppError(400, `Hóa đơn đang ở trạng thái ${invoice.Status}, không thể thu thêm phí`);
  }

  const totalAmount = Number(invoice.TotalAmount);
  const alreadyPaid = invoice.Payments.reduce((s, p) => s + Number(p.Amount), 0);
  const remaining = Math.max(0, totalAmount - alreadyPaid);
  const payAmount = Math.round(Number(Amount));

  if (payAmount <= 0) {
    throw new AppError(400, 'Số tiền thu phải lớn hơn 0');
  }
  if (payAmount > remaining) {
    throw new AppError(
      400,
      `Số tiền thu (${payAmount.toLocaleString('vi-VN')}đ) vượt quá công nợ còn lại (${remaining.toLocaleString('vi-VN')}đ)`
    );
  }

  const newPaidTotal = alreadyPaid + payAmount;
  const nextStatus = newPaidTotal >= totalAmount ? 'PAID' : 'PARTIAL';
  const txCode =
    TransactionCode && TransactionCode.trim()
      ? TransactionCode.trim()
      : `TX-${Method}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const notifyUserIds = Array.from(
    new Set(
      [
        invoice.Student.UserID,
        ...invoice.Student.ParentLinks.map((pl) => pl.ParentUserID),
      ].filter(Boolean)
    )
  );

  const result = await accountantRepo.recordPaymentTx({
    invoiceId,
    paymentData: {
      CommissionID: null,
      Amount: payAmount,
      Method,
      TransactionCode: txCode,
      Status: 'SUCCESS',
      ConfirmedBy: BigInt(actor.UserID),
      PaidAt: new Date(),
    },
    nextInvoiceStatus: nextStatus,
    notifyUserIds,
    notifyTitle: `Xác nhận thu học phí HĐ #${invoiceId}`,
    notifyMessage: `Đã ghi nhận ${payAmount.toLocaleString('vi-VN')} VNĐ (${Method}) cho khóa ${invoice.Course.CourseName}. Trạng thái HĐ: ${nextStatus}.`,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CONFIRM_PAYMENT',
    entityName: 'Invoices',
    entityId: invoiceId,
    oldValues: { Status: invoice.Status, PaidAmount: alreadyPaid },
    newValues: {
      Status: nextStatus,
      PaymentAmount: payAmount,
      Method,
      TransactionCode: txCode,
      PaidAmount: newPaidTotal,
    },
    req,
  });

  return {
    payment: { ...result.payment, Amount: Number(result.payment.Amount) },
    invoice: {
      ...result.invoice,
      TotalAmount: Number(result.invoice.TotalAmount),
      paidAmount: newPaidTotal,
      remainingAmount: Math.max(0, totalAmount - newPaidTotal),
    },
  };
}

// ===== UC 4.2.19: Refunds =====
async function listRefunds({ status } = {}) {
  const rows = await accountantRepo.findRefundRequests({ status });
  return rows.map((r) => ({
    ...r,
    RequestedAmount: Number(r.RequestedAmount),
    ApprovedAmount: r.ApprovedAmount !== null ? Number(r.ApprovedAmount) : null,
    paidAmount: r.Invoice.Payments.reduce((s, p) => s + Number(p.Amount), 0),
  }));
}

async function previewRefund(invoiceId) {
  const inv = await accountantRepo.findInvoiceForRefundPreview(invoiceId);
  if (!inv) throw new AppError(404, 'Không tìm thấy hóa đơn');

  const paidAmount = inv.Payments.reduce((s, p) => s + Number(p.Amount), 0);
  const totalSessions = inv.Course.TotalSessions;
  const completedSessions = inv.Enrollment?.Class?.Schedules?.length || 0;
  const remainingSessions = Math.max(0, totalSessions - completedSessions);
  const suggestedRefundAmount =
    totalSessions > 0 ? Math.round((paidAmount * remainingSessions) / totalSessions) : 0;

  return {
    invoiceId: inv.InvoiceID,
    studentId: inv.StudentID,
    studentName: inv.Student.FullName,
    enrollmentId: inv.EnrollmentID,
    courseName: inv.Course.CourseName,
    invoiceStatus: inv.Status,
    paidAmount,
    totalSessions,
    completedSessions,
    remainingSessions,
    suggestedRefundAmount,
  };
}

async function createRefundRequest(payload, actor, req) {
  const preview = await previewRefund(payload.InvoiceID);
  if (preview.paidAmount <= 0) {
    throw new AppError(400, 'Hóa đơn chưa thanh toán, không thể lập yêu cầu hoàn phí');
  }
  if (preview.invoiceStatus === 'REFUNDED') {
    throw new AppError(400, 'Hóa đơn này đã được hoàn phí trước đó');
  }

  const requestedAmount =
    payload.RequestedAmount !== undefined ? Number(payload.RequestedAmount) : preview.suggestedRefundAmount;
  if (requestedAmount > preview.paidAmount) {
    throw new AppError(400, 'Số tiền yêu cầu hoàn vượt quá số tiền học viên đã đóng');
  }

  const created = await accountantRepo.createRefundRequest({
    InvoiceID: BigInt(payload.InvoiceID),
    StudentID: BigInt(preview.studentId),
    EnrollmentID: preview.enrollmentId ? BigInt(preview.enrollmentId) : null,
    TotalSessions: preview.totalSessions,
    CompletedSessions: preview.completedSessions,
    RemainingSessions: preview.remainingSessions,
    RequestedAmount: requestedAmount,
    ApprovedAmount: null,
    Reason: payload.Reason.trim(),
    Status: 'PENDING',
    RequestedBy: BigInt(actor.UserID),
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_REFUND_REQUEST',
    entityName: 'Refund_Requests',
    entityId: created.RefundRequestID,
    newValues: { InvoiceID: payload.InvoiceID, RequestedAmount: requestedAmount },
    req,
  });

  return { ...created, RequestedAmount: Number(created.RequestedAmount) };
}

async function processRefund(id, { Decision, ApprovedAmount, ProcessNote }, actor, req) {
  const existing = await accountantRepo.findRefundRequestById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy yêu cầu hoàn phí');
  if (!['PENDING', 'APPROVED'].includes(existing.Status)) {
    throw new AppError(400, `Yêu cầu hoàn phí đã kết thúc (${existing.Status})`);
  }

  const paidAmount = existing.Invoice.Payments.reduce((s, p) => s + Number(p.Amount), 0);
  let finalAmount = null;
  if (Decision !== 'REJECTED') {
    finalAmount = ApprovedAmount !== undefined && ApprovedAmount !== null
      ? Number(ApprovedAmount)
      : Number(existing.RequestedAmount);
    if (finalAmount < 0 || finalAmount > paidAmount) {
      throw new AppError(400, 'Số tiền duyệt hoàn phí phải nằm trong khoảng 0 đến số đã đóng');
    }
  }

  const notifyUserIds = Array.from(
    new Set(
      [
        existing.Student.UserID,
        ...existing.Student.ParentLinks.map((pl) => pl.ParentUserID),
      ].filter(Boolean)
    )
  );

  const updated = await accountantRepo.processRefundTx({
    refundRequestId: id,
    decision: Decision,
    approvedAmount: finalAmount,
    processNote: ProcessNote,
    processorId: actor.UserID,
    invoiceId: existing.InvoiceID,
    enrollmentId: existing.EnrollmentID,
    notifyUserIds,
    notifyTitle: `Cập nhật yêu cầu hoàn phí #${id}`,
    notifyMessage:
      Decision === 'PROCESSED'
        ? `Yêu cầu hoàn phí ${finalAmount.toLocaleString('vi-VN')} VNĐ đã được kế toán xử lý hoàn tất.`
        : `Yêu cầu hoàn phí #${id} đã chuyển trạng thái: ${Decision}.`,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'PROCESS_REFUND_REQUEST',
    entityName: 'Refund_Requests',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: Decision, ApprovedAmount: finalAmount, ProcessNote },
    req,
  });

  return {
    ...updated,
    RequestedAmount: Number(updated.RequestedAmount),
    ApprovedAmount: updated.ApprovedAmount !== null ? Number(updated.ApprovedAmount) : null,
  };
}

// ===== UC 4.2.20: Payroll Calculation (Hard Rule #4 & #7) =====
async function getPayrollOverview({ periodMonth } = {}) {
  const targetMonth = periodMonth || getCurrentMonth();
  const upToDate = getEndOfPeriod(targetMonth);

  const [payrolls, unbilledSchedules] = await Promise.all([
    accountantRepo.findPayrolls({ periodMonth: undefined }),
    accountantRepo.findUnbilledDoneSchedules({ upToDate }),
  ]);

  const grouped = {};
  for (const sch of unbilledSchedules) {
    const tId = sch.TeacherID.toString();
    const hours = round2((new Date(sch.EndAt).getTime() - new Date(sch.StartAt).getTime()) / 3600000);
    const hourlyRate = Number(sch.Teacher.HourlyRate);
    const rateFactor = Number(sch.Class.Course.RateFactor);
    const appliedRate = Math.round(hourlyRate * rateFactor);
    const amount = Math.round(hours * appliedRate);

    if (!grouped[tId]) {
      grouped[tId] = {
        teacherId: sch.TeacherID,
        teacherName: sch.Teacher.User.FullName,
        username: sch.Teacher.User.Username,
        baseHourlyRate: hourlyRate,
        totalHours: 0,
        estimatedBaseAmount: 0,
        sessionsCount: 0,
        sessions: [],
      };
    }
    grouped[tId].totalHours = round2(grouped[tId].totalHours + hours);
    grouped[tId].estimatedBaseAmount += amount;
    grouped[tId].sessionsCount += 1;
    grouped[tId].sessions.push({
      scheduleId: sch.ScheduleID,
      classCode: sch.Class.ClassCode,
      courseName: sch.Class.Course.CourseName,
      startAt: sch.StartAt,
      hours,
      baseHourlyRate: hourlyRate,
      rateFactor,
      appliedHourlyRate: appliedRate,
      amount,
    });
  }

  return {
    periodMonth: targetMonth,
    payrolls: payrolls.map(mapPayroll),
    unbilledPreview: Object.values(grouped),
  };
}

async function generatePayrolls({ PeriodMonth, TeacherID }, actor, req) {
  const period = PeriodMonth || getCurrentMonth();
  const upToDate = getEndOfPeriod(period);
  const schedules = await accountantRepo.findUnbilledDoneSchedules({
    upToDate,
    teacherId: TeacherID || null,
  });

  if (schedules.length === 0) {
    throw new AppError(400, 'Không có buổi dạy DONE nào chưa tính lương trong kỳ này');
  }

  const byTeacher = {};
  for (const s of schedules) {
    const k = s.TeacherID.toString();
    if (!byTeacher[k]) byTeacher[k] = [];
    byTeacher[k].push(s);
  }

  const createdPayrolls = [];
  const skippedTeachers = [];

  for (const [tIdStr, list] of Object.entries(byTeacher)) {
    const exists = await accountantRepo.findExistingPayroll(tIdStr, period);
    if (exists) {
      skippedTeachers.push({
        teacherId: Number(tIdStr),
        teacherName: list[0].Teacher.User.FullName,
        reason: `Đã tồn tại bảng lương kỳ ${period} (${exists.Status})`,
      });
      if (TeacherID) {
        throw new AppError(409, `Giáo viên này đã có bảng lương kỳ ${period}`);
      }
      continue;
    }

    let totalHours = 0;
    let baseAmount = 0;
    const detailsData = list.map((sch) => {
      const hours = round2((new Date(sch.EndAt).getTime() - new Date(sch.StartAt).getTime()) / 3600000);
      const hourlyRate = Number(sch.Teacher.HourlyRate);
      const rateFactor = Number(sch.Class.Course.RateFactor);
      const appliedRate = Math.round(hourlyRate * rateFactor);
      const amount = Math.round(hours * appliedRate);
      totalHours = round2(totalHours + hours);
      baseAmount += amount;

      return {
        ScheduleID: sch.ScheduleID,
        TeachingHours: hours,
        AppliedHourlyRate: appliedRate,
        Amount: amount,
        Note: `${sch.Class.ClassCode} (Gốc ${hourlyRate.toLocaleString('vi-VN')} × ${rateFactor})`,
      };
    });

    const created = await accountantRepo.createPayrollWithDetailsTx({
      payrollData: {
        TeacherID: BigInt(tIdStr),
        PeriodMonth: period,
        TotalHours: totalHours,
        BaseAmount: baseAmount,
        AdjustmentAmount: 0,
        AdjustmentReason: null,
        TotalAmount: baseAmount,
        Status: 'DRAFT',
      },
      detailsData,
    });

    createdPayrolls.push(mapPayroll(created));

    await auditService.recordAudit({
      userId: actor.UserID,
      action: 'GENERATE_PAYROLL',
      entityName: 'Payroll',
      entityId: created.PayrollID,
      newValues: {
        TeacherID: Number(tIdStr),
        PeriodMonth: period,
        TotalHours: totalHours,
        BaseAmount: baseAmount,
        SessionsCount: detailsData.length,
      },
      req,
    });
  }

  return {
    periodMonth: period,
    created: createdPayrolls,
    skipped: skippedTeachers,
  };
}

async function adjustPayroll(id, { AdjustmentAmount, AdjustmentReason }, actor, req) {
  const existing = await accountantRepo.findPayrollById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng lương');
  if (!['DRAFT', 'REJECTED'].includes(existing.Status)) {
    throw new AppError(400, `Chỉ điều chỉnh bảng lương ở trạng thái DRAFT/REJECTED (hiện tại: ${existing.Status})`);
  }

  const adj = Math.round(Number(AdjustmentAmount));
  const cleanReason = AdjustmentReason ? AdjustmentReason.trim() : '';
  if (adj !== 0 && !cleanReason) {
    throw new AppError(400, 'Bắt buộc nhập lý do điều chỉnh (AdjustmentReason) khi AdjustmentAmount ≠ 0');
  }

  const totalAmount = Math.round(Number(existing.BaseAmount)) + adj;
  if (totalAmount < 0) {
    throw new AppError(400, 'Tổng thực lĩnh (TotalAmount) không được âm');
  }

  const updated = await accountantRepo.updatePayroll(id, {
    AdjustmentAmount: adj,
    AdjustmentReason: adj === 0 ? null : cleanReason,
    TotalAmount: totalAmount,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'ADJUST_PAYROLL',
    entityName: 'Payroll',
    entityId: id,
    oldValues: {
      AdjustmentAmount: Number(existing.AdjustmentAmount),
      TotalAmount: Number(existing.TotalAmount),
    },
    newValues: {
      AdjustmentAmount: adj,
      AdjustmentReason: adj === 0 ? null : cleanReason,
      TotalAmount: totalAmount,
    },
    req,
  });

  return mapPayroll(updated);
}

async function submitPayroll(id, actor, req) {
  const existing = await accountantRepo.findPayrollById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng lương');
  if (!['DRAFT', 'REJECTED'].includes(existing.Status)) {
    throw new AppError(400, `Bảng lương đang ở trạng thái ${existing.Status}, không thể trình duyệt`);
  }

  const updated = await accountantRepo.updatePayroll(id, { Status: 'PENDING' });
  const directors = await accountantRepo.findUsersByRole('DIRECTOR');
  await accountantRepo.createNotifications(
    directors.map((d) => ({
      UserID: d.UserID,
      Channel: 'IN_APP',
      Title: `Bảng lương chờ duyệt kỳ ${existing.PeriodMonth}`,
      Message: `Kế toán vừa trình duyệt bảng lương GV ${existing.Teacher.User.FullName} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ).`,
      RelatedEntity: 'Payroll',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    }))
  );

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'SUBMIT_PAYROLL',
    entityName: 'Payroll',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: 'PENDING' },
    req,
  });

  return mapPayroll(updated);
}

async function markPayrollPaid(id, actor, req) {
  const existing = await accountantRepo.findPayrollById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng lương');
  if (existing.Status !== 'APPROVED') {
    throw new AppError(400, 'Chỉ được chi trả bảng lương đã được Ban Giám đốc duyệt (APPROVED)');
  }

  const updated = await accountantRepo.updatePayroll(id, {
    Status: 'PAID',
    PaidAt: new Date(),
  });

  await accountantRepo.createNotifications([
    {
      UserID: existing.Teacher.UserID,
      Channel: 'IN_APP',
      Title: `Phiếu lương điện tử kỳ ${existing.PeriodMonth} đã chi trả`,
      Message: `Lương giảng dạy kỳ ${existing.PeriodMonth} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) đã được thanh toán.`,
      RelatedEntity: 'Payroll',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    },
  ]);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'PAY_PAYROLL',
    entityName: 'Payroll',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: 'PAID' },
    req,
  });

  return mapPayroll(updated);
}

async function getPayslipData(id) {
  const [payroll, centerName] = await Promise.all([
    accountantRepo.findPayrollById(id),
    accountantRepo.getSettingValue('CENTER_NAME', 'Apex English Center'),
  ]);
  if (!payroll) throw new AppError(404, 'Không tìm thấy bảng lương');

  return {
    centerName,
    issuedAt: new Date().toISOString(),
    payroll: mapPayroll(payroll),
  };
}

// ===== UC 4.2.21: Commissions Settlement (Hard Rule #5 & #7) =====
async function getCommissionsOverview({ periodMonth } = {}) {
  const targetMonth = periodMonth || getCurrentMonth();
  const upToDate = getEndOfPeriod(targetMonth);

  const [commissions, unsettledPayments, defaultRateStr] = await Promise.all([
    accountantRepo.findCommissions({}),
    accountantRepo.findUnsettledSuccessPayments({ upToDate }),
    accountantRepo.getSettingValue('DEFAULT_COMMISSION_RATE', '8'),
  ]);

  const defaultRate = Number(defaultRateStr) || 8;
  const grouped = {};

  for (const p of unsettledPayments) {
    const sId = p.Invoice.SalesID.toString();
    const amount = Number(p.Amount);
    if (!grouped[sId]) {
      grouped[sId] = {
        salesId: p.Invoice.SalesID,
        salesName: p.Invoice.Sales.FullName,
        username: p.Invoice.Sales.Username,
        qualifiedRevenue: 0,
        paymentsCount: 0,
        commissionRate: defaultRate,
        estimatedCommission: 0,
        payments: [],
      };
    }
    grouped[sId].qualifiedRevenue += amount;
    grouped[sId].paymentsCount += 1;
    grouped[sId].estimatedCommission = Math.round((grouped[sId].qualifiedRevenue * defaultRate) / 100);
    grouped[sId].payments.push({
      paymentId: p.PaymentID,
      invoiceId: p.InvoiceID,
      studentName: p.Invoice.Student.FullName,
      courseCode: p.Invoice.Course.CourseCode,
      amount,
      paidAt: p.PaidAt,
    });
  }

  return {
    periodMonth: targetMonth,
    defaultCommissionRate: defaultRate,
    commissions: commissions.map(mapCommission),
    unsettledPreview: Object.values(grouped),
  };
}

async function generateCommissions({ PeriodMonth, SalesID, CommissionRate }, actor, req) {
  const period = PeriodMonth || getCurrentMonth();
  const upToDate = getEndOfPeriod(period);
  const defaultRateStr = await accountantRepo.getSettingValue('DEFAULT_COMMISSION_RATE', '8');
  const rate = CommissionRate !== undefined ? Number(CommissionRate) : Number(defaultRateStr) || 8;

  const payments = await accountantRepo.findUnsettledSuccessPayments({
    upToDate,
    salesId: SalesID || null,
  });

  if (payments.length === 0) {
    throw new AppError(400, 'Không có giao dịch SUCCESS nào chưa quyết toán hoa hồng (CommissionID IS NULL)');
  }

  const bySales = {};
  for (const p of payments) {
    const k = p.Invoice.SalesID.toString();
    if (!bySales[k]) bySales[k] = [];
    bySales[k].push(p);
  }

  const created = [];
  const skipped = [];

  for (const [sIdStr, list] of Object.entries(bySales)) {
    const exists = await accountantRepo.findExistingCommission(sIdStr, period);
    if (exists) {
      skipped.push({
        salesId: Number(sIdStr),
        salesName: list[0].Invoice.Sales.FullName,
        reason: `Đã tồn tại kỳ hoa hồng ${period} (${exists.Status})`,
      });
      if (SalesID) {
        throw new AppError(409, `Sales này đã có bảng hoa hồng kỳ ${period}`);
      }
      continue;
    }

    const qualifiedRevenue = list.reduce((sum, p) => sum + Number(p.Amount), 0);
    const baseCommission = Math.round((qualifiedRevenue * rate) / 100);
    const paymentIds = list.map((p) => p.PaymentID);

    const comm = await accountantRepo.createCommissionAndLockPaymentsTx({
      commissionData: {
        SalesID: BigInt(sIdStr),
        PeriodMonth: period,
        QualifiedRevenue: qualifiedRevenue,
        CommissionRate: rate,
        BaseCommission: baseCommission,
        AdjustmentAmount: 0,
        AdjustmentReason: null,
        TotalAmount: baseCommission,
        Status: 'DRAFT',
      },
      paymentIds,
    });

    created.push(mapCommission(comm));

    await auditService.recordAudit({
      userId: actor.UserID,
      action: 'GENERATE_COMMISSION',
      entityName: 'Commissions',
      entityId: comm.CommissionID,
      newValues: {
        SalesID: Number(sIdStr),
        PeriodMonth: period,
        QualifiedRevenue: qualifiedRevenue,
        CommissionRate: rate,
        BaseCommission: baseCommission,
        LockedPaymentsCount: paymentIds.length,
      },
      req,
    });
  }

  return { periodMonth: period, created, skipped };
}

async function adjustCommission(id, { AdjustmentAmount, AdjustmentReason }, actor, req) {
  const existing = await accountantRepo.findCommissionById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng hoa hồng');
  if (!['DRAFT', 'REJECTED'].includes(existing.Status)) {
    throw new AppError(400, `Chỉ điều chỉnh hoa hồng ở trạng thái DRAFT/REJECTED (hiện tại: ${existing.Status})`);
  }

  const adj = Math.round(Number(AdjustmentAmount));
  const cleanReason = AdjustmentReason ? AdjustmentReason.trim() : '';
  if (adj !== 0 && !cleanReason) {
    throw new AppError(400, 'Bắt buộc nhập lý do điều chỉnh (AdjustmentReason) khi AdjustmentAmount ≠ 0');
  }

  const totalAmount = Math.round(Number(existing.BaseCommission)) + adj;
  if (totalAmount < 0) {
    throw new AppError(400, 'Tổng hoa hồng thực lĩnh không được âm');
  }

  const updated = await accountantRepo.updateCommission(id, {
    AdjustmentAmount: adj,
    AdjustmentReason: adj === 0 ? null : cleanReason,
    TotalAmount: totalAmount,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'ADJUST_COMMISSION',
    entityName: 'Commissions',
    entityId: id,
    oldValues: { AdjustmentAmount: Number(existing.AdjustmentAmount), TotalAmount: Number(existing.TotalAmount) },
    newValues: { AdjustmentAmount: adj, AdjustmentReason: adj === 0 ? null : cleanReason, TotalAmount: totalAmount },
    req,
  });

  return mapCommission(updated);
}

async function submitCommission(id, actor, req) {
  const existing = await accountantRepo.findCommissionById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng hoa hồng');
  if (!['DRAFT', 'REJECTED'].includes(existing.Status)) {
    throw new AppError(400, `Bảng hoa hồng đang ở trạng thái ${existing.Status}, không thể trình duyệt`);
  }

  const updated = await accountantRepo.updateCommission(id, { Status: 'PENDING' });
  const directors = await accountantRepo.findUsersByRole('DIRECTOR');
  await accountantRepo.createNotifications(
    directors.map((d) => ({
      UserID: d.UserID,
      Channel: 'IN_APP',
      Title: `Bảng hoa hồng chờ duyệt kỳ ${existing.PeriodMonth}`,
      Message: `Kế toán vừa trình duyệt hoa hồng Sales ${existing.Sales.FullName} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ).`,
      RelatedEntity: 'Commissions',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    }))
  );

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'SUBMIT_COMMISSION',
    entityName: 'Commissions',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: 'PENDING' },
    req,
  });

  return mapCommission(updated);
}

async function markCommissionPaid(id, actor, req) {
  const existing = await accountantRepo.findCommissionById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng hoa hồng');
  if (existing.Status !== 'APPROVED') {
    throw new AppError(400, 'Chỉ được chi trả hoa hồng đã được Ban Giám đốc duyệt (APPROVED)');
  }

  const updated = await accountantRepo.updateCommission(id, {
    Status: 'PAID',
    PaidAt: new Date(),
  });

  await accountantRepo.createNotifications([
    {
      UserID: existing.SalesID,
      Channel: 'IN_APP',
      Title: `Hoa hồng kỳ ${existing.PeriodMonth} đã chi trả`,
      Message: `Hoa hồng tuyển sinh kỳ ${existing.PeriodMonth} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) đã được thanh toán.`,
      RelatedEntity: 'Commissions',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    },
  ]);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'PAY_COMMISSION',
    entityName: 'Commissions',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: 'PAID' },
    req,
  });

  return mapCommission(updated);
}

module.exports = {
  mapPayroll,
  mapCommission,
  listInvoices,
  confirmPayment,
  listRefunds,
  previewRefund,
  createRefundRequest,
  processRefund,
  getPayrollOverview,
  generatePayrolls,
  adjustPayroll,
  submitPayroll,
  markPayrollPaid,
  getPayslipData,
  getCommissionsOverview,
  generateCommissions,
  adjustCommission,
  submitCommission,
  markCommissionPaid,
};
