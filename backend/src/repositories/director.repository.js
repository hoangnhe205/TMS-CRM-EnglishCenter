const prisma = require('../config/prisma');

async function getDashboardRawData() {
  const [
    successPayments,
    leads,
    invoices,
    attendances,
    openClasses,
    activeStudentsCount,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: { Status: 'SUCCESS' },
      select: {
        PaymentID: true,
        Amount: true,
        PaidAt: true,
        CreatedAt: true,
        Method: true,
      },
    }),
    prisma.lead.findMany({
      select: {
        LeadID: true,
        Source: true,
        Status: true,
      },
    }),
    prisma.invoice.findMany({
      where: { Status: { in: ['UNPAID', 'PARTIAL', 'PAID'] } },
      select: {
        InvoiceID: true,
        TotalAmount: true,
        DueDate: true,
        Status: true,
        Student: {
          select: {
            StudentID: true,
            FullName: true,
            Phone: true,
          },
        },
        Course: {
          select: {
            CourseCode: true,
            CourseName: true,
          },
        },
        Payments: {
          where: { Status: 'SUCCESS' },
          select: { Amount: true },
        },
      },
      orderBy: { DueDate: 'asc' },
    }),
    prisma.attendance.groupBy({
      by: ['Status'],
      _count: { AttendanceID: true },
    }),
    prisma.class.findMany({
      where: { Status: 'OPEN' },
      select: {
        ClassID: true,
        ClassCode: true,
        MaxStudents: true,
        Course: {
          select: { CourseName: true },
        },
        Enrollments: {
          where: { Status: 'ACTIVE' },
          select: { EnrollmentID: true },
        },
      },
      orderBy: { ClassCode: 'asc' },
    }),
    prisma.student.count({
      where: { Status: 'ACTIVE' },
    }),
  ]);

  return {
    successPayments,
    leads,
    invoices,
    attendances,
    openClasses,
    activeStudentsCount,
  };
}

module.exports = {
  getDashboardRawData,
};
