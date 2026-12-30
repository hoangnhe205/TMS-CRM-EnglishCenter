const AppError = require('../utils/appError');
const directorRepository = require('../repositories/director.repository');
const accountantRepo = require('../repositories/accountant.repository');
const accountantService = require('./accountant.service');
const auditService = require('./audit.service');

const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'EXCUSED', 'ABSENT'];

function toMonthKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function toMonthLabel(year, monthIndex) {
  return `T${monthIndex + 1}/${year}`;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

async function getDirectorDashboard({ months = 6 } = {}) {
  const safeMonths = Math.min(12, Math.max(3, Number(months) || 6));
  const raw = await directorRepository.getDashboardRawData();

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentMonthKey = toMonthKey(now);

  // 1. Monthly Actual Revenue (from Payments.Status = SUCCESS)
  const monthBuckets = [];
  const bucketMap = {};
  for (let i = safeMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = toMonthKey(d);
    const bucket = {
      month: key,
      label: toMonthLabel(d.getFullYear(), d.getMonth()),
      revenue: 0,
      paymentCount: 0,
    };
    monthBuckets.push(bucket);
    bucketMap[key] = bucket;
  }

  let totalActualRevenue = 0;
  let currentMonthRevenue = 0;
  for (const p of raw.successPayments) {
    const amount = Number(p.Amount || 0);
    totalActualRevenue += amount;
    const payDate = p.PaidAt ? new Date(p.PaidAt) : new Date(p.CreatedAt);
    const key = toMonthKey(payDate);
    if (key === currentMonthKey) {
      currentMonthRevenue += amount;
    }
    if (bucketMap[key]) {
      bucketMap[key].revenue += amount;
      bucketMap[key].paymentCount += 1;
    }
  }

  // 2. Lead Conversion Funnel & By Source
  const totalLeads = raw.leads.length;
  const statusMap = LEAD_STATUSES.reduce((acc, st) => {
    acc[st] = 0;
    return acc;
  }, {});
  const sourceMap = {};

  for (const lead of raw.leads) {
    statusMap[lead.Status] = (statusMap[lead.Status] || 0) + 1;
    if (!sourceMap[lead.Source]) {
      sourceMap[lead.Source] = { source: lead.Source, total: 0, converted: 0 };
    }
    sourceMap[lead.Source].total += 1;
    if (lead.Status === 'CONVERTED') {
      sourceMap[lead.Source].converted += 1;
    }
  }

  const convertedLeads = statusMap.CONVERTED || 0;
  const leadConversionRate = totalLeads > 0 ? round1((convertedLeads / totalLeads) * 100) : 0;

  const leadFunnel = LEAD_STATUSES.map((status) => ({
    status,
    count: statusMap[status] || 0,
    percentage: totalLeads > 0 ? round1(((statusMap[status] || 0) / totalLeads) * 100) : 0,
  }));

  const leadBySource = Object.values(sourceMap)
    .map((item) => ({
      ...item,
      conversionRate: item.total > 0 ? round1((item.converted / item.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // 3. Overdue Debt & Debt Summary
  const overdueInvoices = [];
  let overdueDebtAmount = 0;
  let totalPaid = 0;
  let totalPartialPaid = 0;
  let totalRemainingNotDue = 0;

  for (const inv of raw.invoices) {
    const totalAmount = Number(inv.TotalAmount || 0);
    const paidAmount = inv.Payments.reduce((s, p) => s + Number(p.Amount || 0), 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);

    if (inv.Status === 'PAID') {
      totalPaid += paidAmount;
      continue;
    }

    if (inv.Status === 'PARTIAL') {
      totalPartialPaid += paidAmount;
    }

    const dueDate = new Date(inv.DueDate);
    const dueLocal = new Date(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
    const diffMs = todayStart.getTime() - dueLocal.getTime();
    const daysOverdue = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (daysOverdue > 0 && remainingAmount > 0) {
      overdueDebtAmount += remainingAmount;
      overdueInvoices.push({
        invoiceId: Number(inv.InvoiceID),
        studentName: inv.Student.FullName,
        studentPhone: inv.Student.Phone,
        courseCode: inv.Course.CourseCode,
        courseName: inv.Course.CourseName,
        dueDate: inv.DueDate,
        daysOverdue,
        totalAmount,
        paidAmount,
        remainingAmount,
        status: inv.Status,
      });
    } else if (remainingAmount > 0) {
      totalRemainingNotDue += remainingAmount;
    }
  }

  overdueInvoices.sort((a, b) => b.daysOverdue - a.daysOverdue);

  // 4. Attendance Breakdown & Rate
  const attMap = ATTENDANCE_STATUSES.reduce((acc, st) => {
    acc[st] = 0;
    return acc;
  }, {});
  let totalAttendanceRecords = 0;

  for (const row of raw.attendances) {
    const count = row._count.AttendanceID;
    attMap[row.Status] = count;
    totalAttendanceRecords += count;
  }

  const attendedCount = (attMap.PRESENT || 0) + (attMap.LATE || 0);
  const attendanceRate =
    totalAttendanceRecords > 0 ? round1((attendedCount / totalAttendanceRecords) * 100) : 0;

  const attendanceBreakdown = ATTENDANCE_STATUSES.map((status) => ({
    status,
    count: attMap[status] || 0,
    percentage:
      totalAttendanceRecords > 0 ? round1(((attMap[status] || 0) / totalAttendanceRecords) * 100) : 0,
  }));

  // 5. Class Occupancy
  const classOccupancy = raw.openClasses.map((cls) => {
    const activeStudents = cls.Enrollments.length;
    const maxStudents = cls.MaxStudents;
    return {
      classId: Number(cls.ClassID),
      classCode: cls.ClassCode,
      courseName: cls.Course.CourseName,
      activeStudents,
      maxStudents,
      occupancyRate: maxStudents > 0 ? round1((activeStudents / maxStudents) * 100) : 0,
    };
  });

  const totalSeats = classOccupancy.reduce((s, c) => s + c.maxStudents, 0);
  const totalEnrolled = classOccupancy.reduce((s, c) => s + c.activeStudents, 0);
  const averageOccupancyRate = totalSeats > 0 ? round1((totalEnrolled / totalSeats) * 100) : 0;

  return {
    kpis: {
      totalActualRevenue,
      currentMonthRevenue,
      currentMonthKey,
      leadConversionRate,
      convertedLeads,
      totalLeads,
      overdueDebtAmount,
      overdueInvoicesCount: overdueInvoices.length,
      attendanceRate,
      totalAttendanceRecords,
      activeStudentsCount: raw.activeStudentsCount,
      openClassesCount: classOccupancy.length,
      averageOccupancyRate,
    },
    monthlyRevenue: monthBuckets,
    leadFunnel,
    leadBySource,
    overdueInvoices,
    debtSummary: {
      totalPaid,
      totalPartialPaid,
      totalRemainingNotDue,
      totalOverdue: overdueDebtAmount,
    },
    attendanceBreakdown,
    classOccupancy,
  };
}

// ===== UC 4.2.5: Payroll & Commission Approvals + Electronic Payslip =====
async function getApprovalsOverview({ status } = {}) {
  const [payrollsRaw, commissionsRaw] = await Promise.all([
    accountantRepo.findPayrolls({ status: status || undefined }),
    accountantRepo.findCommissions({ status: status || undefined }),
  ]);

  const payrolls = payrollsRaw.map(accountantService.mapPayroll);
  const commissions = commissionsRaw.map(accountantService.mapCommission);

  const pendingPayrolls = payrolls.filter((p) => p.Status === 'PENDING');
  const pendingCommissions = commissions.filter((c) => c.Status === 'PENDING');
  const totalPendingAmount =
    pendingPayrolls.reduce((s, p) => s + p.TotalAmount, 0) +
    pendingCommissions.reduce((s, c) => s + c.TotalAmount, 0);

  return {
    payrolls,
    commissions,
    summary: {
      pendingPayrollsCount: pendingPayrolls.length,
      pendingCommissionsCount: pendingCommissions.length,
      totalPendingAmount,
    },
  };
}

async function reviewPayroll(id, { Decision, Note }, actor, req) {
  const existing = await accountantRepo.findPayrollById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng lương');
  if (existing.Status !== 'PENDING') {
    throw new AppError(400, `Bảng lương không ở trạng thái PENDING (hiện tại: ${existing.Status})`);
  }

  const updated = await accountantRepo.updatePayroll(id, {
    Status: Decision,
    ApprovedBy: BigInt(actor.UserID),
    ApprovedAt: new Date(),
  });

  const accountants = await accountantRepo.findUsersByRole('ACCOUNTANT');
  const notifyRows = accountants.map((a) => ({
    UserID: a.UserID,
    Channel: 'IN_APP',
    Title: `Ban Giám đốc đã ${Decision === 'APPROVED' ? 'DUYỆT' : 'TỪ CHỐI'} bảng lương kỳ ${existing.PeriodMonth}`,
    Message: `Bảng lương GV ${existing.Teacher.User.FullName} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) → ${Decision}.${Note ? ` Ghi chú: ${Note}` : ''}`,
    RelatedEntity: 'Payroll',
    RelatedID: BigInt(id),
    Status: 'SENT',
    IsRead: false,
  }));

  if (Decision === 'APPROVED') {
    notifyRows.push({
      UserID: existing.Teacher.UserID,
      Channel: 'IN_APP',
      Title: `Phiếu lương điện tử kỳ ${existing.PeriodMonth} đã được duyệt`,
      Message: `Bảng lương giảng dạy kỳ ${existing.PeriodMonth} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) đã được Ban Giám đốc phê duyệt.`,
      RelatedEntity: 'Payroll',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    });
  }

  await accountantRepo.createNotifications(notifyRows);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: Decision === 'APPROVED' ? 'APPROVE_PAYROLL' : 'REJECT_PAYROLL',
    entityName: 'Payroll',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: Decision, Note: Note || null },
    req,
  });

  return accountantService.mapPayroll(updated);
}

async function reviewCommission(id, { Decision, Note }, actor, req) {
  const existing = await accountantRepo.findCommissionById(id);
  if (!existing) throw new AppError(404, 'Không tìm thấy bảng hoa hồng');
  if (existing.Status !== 'PENDING') {
    throw new AppError(400, `Bảng hoa hồng không ở trạng thái PENDING (hiện tại: ${existing.Status})`);
  }

  const updated = await accountantRepo.updateCommission(id, {
    Status: Decision,
    ApprovedBy: BigInt(actor.UserID),
    ApprovedAt: new Date(),
  });

  const accountants = await accountantRepo.findUsersByRole('ACCOUNTANT');
  const notifyRows = [
    ...accountants.map((a) => ({
      UserID: a.UserID,
      Channel: 'IN_APP',
      Title: `Ban Giám đốc đã ${Decision === 'APPROVED' ? 'DUYỆT' : 'TỪ CHỐI'} hoa hồng kỳ ${existing.PeriodMonth}`,
      Message: `Hoa hồng Sales ${existing.Sales.FullName} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) → ${Decision}.${Note ? ` Ghi chú: ${Note}` : ''}`,
      RelatedEntity: 'Commissions',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    })),
    {
      UserID: existing.SalesID,
      Channel: 'IN_APP',
      Title: `Hoa hồng kỳ ${existing.PeriodMonth} → ${Decision}`,
      Message: `Quyết toán hoa hồng kỳ ${existing.PeriodMonth} (${Number(existing.TotalAmount).toLocaleString('vi-VN')} VNĐ) đã được Ban Giám đốc ${Decision === 'APPROVED' ? 'phê duyệt' : 'từ chối'}.`,
      RelatedEntity: 'Commissions',
      RelatedID: BigInt(id),
      Status: 'SENT',
      IsRead: false,
    },
  ];
  await accountantRepo.createNotifications(notifyRows);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: Decision === 'APPROVED' ? 'APPROVE_COMMISSION' : 'REJECT_COMMISSION',
    entityName: 'Commissions',
    entityId: id,
    oldValues: { Status: existing.Status },
    newValues: { Status: Decision, Note: Note || null },
    req,
  });

  return accountantService.mapCommission(updated);
}

async function getPayrollPayslip(id) {
  return accountantService.getPayslipData(id);
}

module.exports = {
  getDirectorDashboard,
  getApprovalsOverview,
  reviewPayroll,
  reviewCommission,
  getPayrollPayslip,
};
