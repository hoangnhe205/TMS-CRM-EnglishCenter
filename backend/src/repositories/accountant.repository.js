const prisma = require('../config/prisma');

// ===== Helpers =====
async function findUsersByRole(role) {
  return prisma.user.findMany({
    where: { Role: role, Status: 'ACTIVE' },
    select: { UserID: true, FullName: true, Username: true },
  });
}

async function getSettingValue(key, fallback) {
  const row = await prisma.systemSetting.findUnique({
    where: { SettingKey: key },
    select: { SettingValue: true },
  });
  return row ? row.SettingValue : fallback;
}

// ===== UC 4.2.18: Invoices & Payments =====
async function findInvoices({ where }) {
  return prisma.invoice.findMany({
    where,
    include: {
      Student: {
        select: { StudentID: true, FullName: true, Phone: true, UserID: true },
      },
      Course: {
        select: { CourseID: true, CourseCode: true, CourseName: true, TotalSessions: true },
      },
      Sales: {
        select: { UserID: true, Username: true, FullName: true },
      },
      Enrollment: {
        select: {
          EnrollmentID: true,
          Status: true,
          Class: { select: { ClassID: true, ClassCode: true } },
        },
      },
      Payments: {
        orderBy: { CreatedAt: 'desc' },
        include: {
          Confirmer: { select: { UserID: true, Username: true, FullName: true } },
        },
      },
    },
    orderBy: [{ IssuedAt: 'desc' }, { InvoiceID: 'desc' }],
  });
}

async function findInvoiceForPayment(invoiceId) {
  return prisma.invoice.findUnique({
    where: { InvoiceID: BigInt(invoiceId) },
    include: {
      Student: {
        select: {
          StudentID: true,
          FullName: true,
          UserID: true,
          ParentLinks: {
            select: { ParentUserID: true },
          },
        },
      },
      Course: { select: { CourseID: true, CourseCode: true, CourseName: true } },
      Payments: {
        where: { Status: 'SUCCESS' },
        select: { PaymentID: true, Amount: true },
      },
    },
  });
}

async function recordPaymentTx({
  invoiceId,
  paymentData,
  nextInvoiceStatus,
  notifyUserIds,
  notifyTitle,
  notifyMessage,
}) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        ...paymentData,
        InvoiceID: BigInt(invoiceId),
      },
    });

    const invoice = await tx.invoice.update({
      where: { InvoiceID: BigInt(invoiceId) },
      data: { Status: nextInvoiceStatus },
      include: {
        Student: { select: { StudentID: true, FullName: true } },
        Course: { select: { CourseCode: true, CourseName: true } },
      },
    });

    if (notifyUserIds.length > 0) {
      await tx.notification.createMany({
        data: notifyUserIds.map((uid) => ({
          UserID: BigInt(uid),
          Channel: 'IN_APP',
          Title: notifyTitle,
          Message: notifyMessage,
          RelatedEntity: 'Invoices',
          RelatedID: BigInt(invoiceId),
          Status: 'SENT',
          IsRead: false,
        })),
      });
    }

    return { payment, invoice };
  });
}

// ===== UC 4.2.19: Refunds =====
async function findRefundRequests({ status } = {}) {
  const where = status ? { Status: status } : {};
  return prisma.refundRequest.findMany({
    where,
    include: {
      Student: { select: { StudentID: true, FullName: true, Phone: true, UserID: true } },
      Invoice: {
        include: {
          Course: { select: { CourseID: true, CourseCode: true, CourseName: true, TotalSessions: true } },
          Payments: {
            where: { Status: 'SUCCESS' },
            select: { Amount: true },
          },
        },
      },
      Enrollment: {
        include: {
          Class: { select: { ClassID: true, ClassCode: true } },
        },
      },
      Requester: { select: { UserID: true, Username: true, FullName: true } },
      Processor: { select: { UserID: true, Username: true, FullName: true } },
    },
    orderBy: [{ Status: 'asc' }, { CreatedAt: 'desc' }],
  });
}

async function findInvoiceForRefundPreview(invoiceId) {
  const inv = await prisma.invoice.findUnique({
    where: { InvoiceID: BigInt(invoiceId) },
    include: {
      Course: true,
      Student: {
        select: {
          StudentID: true,
          FullName: true,
          UserID: true,
          ParentLinks: { select: { ParentUserID: true } },
        },
      },
      Enrollment: {
        include: {
          Class: {
            include: {
              Schedules: {
                where: { Status: 'DONE' },
                select: { ScheduleID: true },
              },
            },
          },
        },
      },
      Payments: {
        where: { Status: 'SUCCESS' },
        select: { Amount: true },
      },
    },
  });
  return inv;
}

async function createRefundRequest(data) {
  return prisma.refundRequest.create({
    data,
    include: {
      Student: { select: { StudentID: true, FullName: true } },
      Invoice: { select: { InvoiceID: true, Status: true, TotalAmount: true } },
    },
  });
}

async function findRefundRequestById(id) {
  return prisma.refundRequest.findUnique({
    where: { RefundRequestID: BigInt(id) },
    include: {
      Student: {
        select: {
          StudentID: true,
          FullName: true,
          UserID: true,
          ParentLinks: { select: { ParentUserID: true } },
        },
      },
      Invoice: {
        include: {
          Payments: { where: { Status: 'SUCCESS' }, select: { Amount: true } },
        },
      },
    },
  });
}

async function processRefundTx({
  refundRequestId,
  decision,
  approvedAmount,
  processNote,
  processorId,
  invoiceId,
  enrollmentId,
  notifyUserIds,
  notifyTitle,
  notifyMessage,
}) {
  return prisma.$transaction(async (tx) => {
    const updatedRefund = await tx.refundRequest.update({
      where: { RefundRequestID: BigInt(refundRequestId) },
      data: {
        Status: decision,
        ApprovedAmount: approvedAmount,
        ProcessNote: processNote || null,
        ProcessedBy: BigInt(processorId),
        ProcessedAt: new Date(),
      },
    });

    if (decision === 'PROCESSED') {
      await tx.invoice.update({
        where: { InvoiceID: BigInt(invoiceId) },
        data: { Status: 'REFUNDED' },
      });
      if (enrollmentId) {
        await tx.enrollment.update({
          where: { EnrollmentID: BigInt(enrollmentId) },
          data: { Status: 'CANCELLED', LeftAt: new Date() },
        });
      }
    }

    if (notifyUserIds.length > 0) {
      await tx.notification.createMany({
        data: notifyUserIds.map((uid) => ({
          UserID: BigInt(uid),
          Channel: 'IN_APP',
          Title: notifyTitle,
          Message: notifyMessage,
          RelatedEntity: 'Refund_Requests',
          RelatedID: BigInt(refundRequestId),
          Status: 'SENT',
          IsRead: false,
        })),
      });
    }

    return updatedRefund;
  });
}

// ===== UC 4.2.20: Payroll =====
const PAYROLL_INCLUDE = {
  Teacher: {
    select: {
      TeacherID: true,
      UserID: true,
      Specialization: true,
      HourlyRate: true,
      User: {
        select: {
          UserID: true,
          Username: true,
          FullName: true,
          Email: true,
          Phone: true,
        },
      },
    },
  },
  Approver: {
    select: { UserID: true, Username: true, FullName: true, Role: true },
  },
  Details: {
    orderBy: { Schedule: { StartAt: 'asc' } },
    include: {
      Schedule: {
        select: {
          ScheduleID: true,
          StartAt: true,
          EndAt: true,
          SessionType: true,
          Class: {
            select: {
              ClassID: true,
              ClassCode: true,
              Course: {
                select: {
                  CourseID: true,
                  CourseCode: true,
                  CourseName: true,
                  RateFactor: true,
                },
              },
            },
          },
          Room: { select: { RoomName: true } },
        },
      },
    },
  },
};

async function findPayrolls({ periodMonth, status } = {}) {
  const where = {};
  if (periodMonth) where.PeriodMonth = periodMonth;
  if (status) where.Status = status;
  return prisma.payroll.findMany({
    where,
    include: PAYROLL_INCLUDE,
    orderBy: [{ PeriodMonth: 'desc' }, { PayrollID: 'desc' }],
  });
}

async function findPayrollById(id) {
  return prisma.payroll.findUnique({
    where: { PayrollID: BigInt(id) },
    include: PAYROLL_INCLUDE,
  });
}

async function findUnbilledDoneSchedules({ upToDate, teacherId } = {}) {
  const where = {
    Status: 'DONE',
    PayrollDetail: { is: null },
  };
  if (upToDate) {
    where.EndAt = { lte: upToDate };
  }
  if (teacherId) {
    where.TeacherID = BigInt(teacherId);
  }
  return prisma.schedule.findMany({
    where,
    include: {
      Teacher: {
        select: {
          TeacherID: true,
          UserID: true,
          Specialization: true,
          HourlyRate: true,
          User: { select: { FullName: true, Username: true, Email: true } },
        },
      },
      Class: {
        select: {
          ClassID: true,
          ClassCode: true,
          Course: {
            select: {
              CourseID: true,
              CourseCode: true,
              CourseName: true,
              RateFactor: true,
            },
          },
        },
      },
      Room: { select: { RoomName: true } },
    },
    orderBy: { StartAt: 'asc' },
  });
}

async function findExistingPayroll(teacherId, periodMonth) {
  return prisma.payroll.findUnique({
    where: {
      TeacherID_PeriodMonth: {
        TeacherID: BigInt(teacherId),
        PeriodMonth: periodMonth,
      },
    },
  });
}

async function createPayrollWithDetailsTx({ payrollData, detailsData }) {
  return prisma.$transaction(async (tx) => {
    const payroll = await tx.payroll.create({ data: payrollData });
    await tx.payrollDetail.createMany({
      data: detailsData.map((d) => ({
        ...d,
        PayrollID: payroll.PayrollID,
      })),
    });
    return tx.payroll.findUnique({
      where: { PayrollID: payroll.PayrollID },
      include: PAYROLL_INCLUDE,
    });
  });
}

async function updatePayroll(id, data) {
  return prisma.payroll.update({
    where: { PayrollID: BigInt(id) },
    data,
    include: PAYROLL_INCLUDE,
  });
}

// ===== UC 4.2.21: Commissions =====
const COMMISSION_INCLUDE = {
  Sales: {
    select: {
      UserID: true,
      Username: true,
      FullName: true,
      Email: true,
      Phone: true,
    },
  },
  Approver: {
    select: { UserID: true, Username: true, FullName: true, Role: true },
  },
  Payments: {
    orderBy: { PaidAt: 'asc' },
    include: {
      Invoice: {
        select: {
          InvoiceID: true,
          TotalAmount: true,
          Student: { select: { StudentID: true, FullName: true } },
          Course: { select: { CourseCode: true, CourseName: true } },
        },
      },
    },
  },
};

async function findCommissions({ periodMonth, status } = {}) {
  const where = {};
  if (periodMonth) where.PeriodMonth = periodMonth;
  if (status) where.Status = status;
  return prisma.commission.findMany({
    where,
    include: COMMISSION_INCLUDE,
    orderBy: [{ PeriodMonth: 'desc' }, { CommissionID: 'desc' }],
  });
}

async function findCommissionById(id) {
  return prisma.commission.findUnique({
    where: { CommissionID: BigInt(id) },
    include: COMMISSION_INCLUDE,
  });
}

async function findUnsettledSuccessPayments({ upToDate, salesId } = {}) {
  const where = {
    Status: 'SUCCESS',
    CommissionID: null,
    Invoice: {
      SalesID: salesId ? BigInt(salesId) : { not: null },
    },
  };
  if (upToDate) {
    where.PaidAt = { lte: upToDate };
  }
  return prisma.payment.findMany({
    where,
    include: {
      Invoice: {
        select: {
          InvoiceID: true,
          SalesID: true,
          TotalAmount: true,
          Sales: { select: { UserID: true, Username: true, FullName: true, Email: true } },
          Student: { select: { StudentID: true, FullName: true } },
          Course: { select: { CourseCode: true, CourseName: true } },
        },
      },
    },
    orderBy: { PaidAt: 'asc' },
  });
}

async function findExistingCommission(salesId, periodMonth) {
  return prisma.commission.findUnique({
    where: {
      SalesID_PeriodMonth: {
        SalesID: BigInt(salesId),
        PeriodMonth: periodMonth,
      },
    },
  });
}

async function createCommissionAndLockPaymentsTx({ commissionData, paymentIds }) {
  return prisma.$transaction(async (tx) => {
    const commission = await tx.commission.create({ data: commissionData });
    const updateResult = await tx.payment.updateMany({
      where: {
        PaymentID: { in: paymentIds.map((id) => BigInt(id)) },
        CommissionID: null,
        Status: 'SUCCESS',
      },
      data: {
        CommissionID: commission.CommissionID,
      },
    });
    if (updateResult.count === 0) {
      throw new Error('Không còn giao dịch chưa chốt hoa hồng (có thể đã được xử lý đồng thời)');
    }
    return tx.commission.findUnique({
      where: { CommissionID: commission.CommissionID },
      include: COMMISSION_INCLUDE,
    });
  });
}

async function updateCommission(id, data) {
  return prisma.commission.update({
    where: { CommissionID: BigInt(id) },
    data,
    include: COMMISSION_INCLUDE,
  });
}

async function createNotifications(rows) {
  if (!rows || rows.length === 0) return;
  await prisma.notification.createMany({ data: rows });
}

module.exports = {
  findUsersByRole,
  getSettingValue,
  findInvoices,
  findInvoiceForPayment,
  recordPaymentTx,
  findRefundRequests,
  findInvoiceForRefundPreview,
  createRefundRequest,
  findRefundRequestById,
  processRefundTx,
  findPayrolls,
  findPayrollById,
  findUnbilledDoneSchedules,
  findExistingPayroll,
  createPayrollWithDetailsTx,
  updatePayroll,
  findCommissions,
  findCommissionById,
  findUnsettledSuccessPayments,
  findExistingCommission,
  createCommissionAndLockPaymentsTx,
  updateCommission,
  createNotifications,
};
