const prisma = require('../config/prisma');

async function findParentChildren(parentUserId) {
  return prisma.studentParent.findMany({
    where: { ParentUserID: BigInt(parentUserId) },
    include: {
      Student: {
        select: {
          StudentID: true,
          FullName: true,
          DateOfBirth: true,
          Phone: true,
          Status: true,
        },
      },
    },
    orderBy: [{ IsPrimary: 'desc' }, { StudentID: 'asc' }],
  });
}

async function findStudentBasic(studentId) {
  return prisma.student.findUnique({
    where: { StudentID: BigInt(studentId) },
    select: {
      StudentID: true,
      FullName: true,
      DateOfBirth: true,
      Phone: true,
      Status: true,
      UserID: true,
    },
  });
}

async function findStudentSchedules({ studentId, weekStart, weekEnd }) {
  const sBig = BigInt(studentId);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      StudentID: sBig,
      Status: { in: ['ACTIVE', 'PAUSED'] },
    },
    select: { ClassID: true, Status: true },
  });

  const classIds = enrollments.map((e) => e.ClassID);
  if (classIds.length === 0) return [];

  return prisma.schedule.findMany({
    where: {
      ClassID: { in: classIds },
      StartAt: { gte: weekStart, lt: weekEnd },
    },
    include: {
      Class: {
        select: {
          ClassID: true,
          ClassCode: true,
          Course: {
            select: { CourseCode: true, CourseName: true },
          },
        },
      },
      Room: {
        select: { RoomName: true, Location: true, RoomType: true },
      },
      Teacher: {
        select: {
          User: { select: { FullName: true } },
        },
      },
      Attendances: {
        where: { StudentID: sBig },
        select: { Status: true, Note: true },
      },
    },
    orderBy: { StartAt: 'asc' },
  });
}

async function findStudentAcademics(studentId) {
  const sBig = BigInt(studentId);
  const [scores, attendances] = await Promise.all([
    prisma.score.findMany({
      where: { StudentID: sBig },
      include: {
        Class: {
          select: {
            ClassCode: true,
            Course: { select: { CourseCode: true, CourseName: true } },
          },
        },
        Grader: {
          select: { User: { select: { FullName: true } } },
        },
      },
      orderBy: [{ ExamDate: 'desc' }, { ScoreID: 'desc' }],
    }),
    prisma.attendance.findMany({
      where: { StudentID: sBig },
      include: {
        Schedule: {
          select: {
            StartAt: true,
            EndAt: true,
            Class: {
              select: {
                ClassCode: true,
                Course: { select: { CourseName: true } },
              },
            },
            Room: { select: { RoomName: true } },
          },
        },
      },
      orderBy: { Schedule: { StartAt: 'desc' } },
    }),
  ]);

  return { scores, attendances };
}

async function findStudentInvoices(studentId) {
  return prisma.invoice.findMany({
    where: { StudentID: BigInt(studentId) },
    include: {
      Course: {
        select: { CourseCode: true, CourseName: true, TotalSessions: true },
      },
      Payments: {
        orderBy: { CreatedAt: 'desc' },
      },
    },
    orderBy: [{ Status: 'asc' }, { DueDate: 'asc' }],
  });
}

async function findInvoiceById(invoiceId) {
  return prisma.invoice.findUnique({
    where: { InvoiceID: BigInt(invoiceId) },
    include: {
      Course: true,
      Student: {
        include: {
          ParentLinks: { select: { ParentUserID: true } },
        },
      },
      Payments: {
        where: { Status: 'SUCCESS' },
        select: { Amount: true },
      },
    },
  });
}

async function getSettingValue(key, fallback) {
  const row = await prisma.systemSetting.findUnique({
    where: { SettingKey: key },
    select: { SettingValue: true },
  });
  return row ? row.SettingValue : fallback;
}

async function createPendingPayment(data) {
  return prisma.payment.create({ data });
}

async function findPaymentByTxCode(txCode) {
  return prisma.payment.findUnique({
    where: { TransactionCode: txCode },
    include: {
      Invoice: {
        include: {
          Course: true,
          Student: {
            include: {
              ParentLinks: { select: { ParentUserID: true } },
            },
          },
          Payments: {
            where: { Status: 'SUCCESS' },
            select: { Amount: true },
          },
        },
      },
    },
  });
}

async function processWebhookSuccessTx({
  paymentId,
  invoiceId,
  nextInvoiceStatus,
  notifications,
}) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { PaymentID: BigInt(paymentId) },
      data: {
        Status: 'SUCCESS',
        PaidAt: new Date(),
      },
    });

    const invoice = await tx.invoice.update({
      where: { InvoiceID: BigInt(invoiceId) },
      data: { Status: nextInvoiceStatus },
    });

    if (notifications.length > 0) {
      await tx.notification.createMany({ data: notifications });
    }

    return { payment, invoice };
  });
}

async function markPaymentFailed(paymentId) {
  return prisma.payment.update({
    where: { PaymentID: BigInt(paymentId) },
    data: { Status: 'FAILED' },
  });
}

async function findUsersByRole(role) {
  return prisma.user.findMany({
    where: { Role: role, Status: 'ACTIVE' },
    select: { UserID: true },
  });
}

async function findStudentRequestsData(studentId) {
  const sBig = BigInt(studentId);
  const [requests, enrollments, openClasses] = await Promise.all([
    prisma.studentRequest.findMany({
      where: { StudentID: sBig },
      include: {
        Enrollment: {
          include: {
            Class: {
              select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } },
            },
          },
        },
        TargetClass: {
          select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } },
        },
        Reviewer: { select: { FullName: true, Username: true } },
      },
      orderBy: { CreatedAt: 'desc' },
    }),
    prisma.enrollment.findMany({
      where: { StudentID: sBig, Status: { in: ['ACTIVE', 'PAUSED'] } },
      include: {
        Class: {
          select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } },
        },
      },
    }),
    prisma.class.findMany({
      where: { Status: 'OPEN' },
      select: {
        ClassID: true,
        ClassCode: true,
        MaxStudents: true,
        Course: { select: { CourseName: true } },
      },
      orderBy: { ClassCode: 'asc' },
    }),
  ]);
  return { requests, enrollments, openClasses };
}

async function createStudentRequestTx({ data, academicUserIds, studentName }) {
  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.studentRequest.create({ data });
    if (academicUserIds.length > 0) {
      await tx.notification.createMany({
        data: academicUserIds.map((uid) => ({
          UserID: uid,
          Channel: 'IN_APP',
          Title: `Đơn ${data.RequestType} mới từ Cổng học viên`,
          Message: `Học viên ${studentName} vừa gửi đơn ${data.RequestType}. Lý do: ${data.Reason}`,
          RelatedEntity: 'Student_Requests',
          RelatedID: reqRecord.RequestID,
          Status: 'SENT',
          IsRead: false,
        })),
      });
    }
    return reqRecord;
  });
}

module.exports = {
  findParentChildren,
  findStudentBasic,
  findStudentSchedules,
  findStudentAcademics,
  findStudentInvoices,
  findInvoiceById,
  getSettingValue,
  createPendingPayment,
  findPaymentByTxCode,
  processWebhookSuccessTx,
  markPaymentFailed,
  findUsersByRole,
  findStudentRequestsData,
  createStudentRequestTx,
};
