const prisma = require('../config/prisma');

const SALES_USER_SELECT = {
  UserID: true,
  Username: true,
  FullName: true,
  Email: true,
  Phone: true,
};

async function findLeadsByPhone(normalizedDigits, rawPhone, excludeLeadId = null) {
  const rows = await prisma.$queryRaw`
    SELECT l.LeadID
    FROM Leads l
    WHERE REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(l.Phone, ' ', ''), '-', ''), '.', ''), '(', ''), ')', '') = ${normalizedDigits}
       OR l.Phone = ${rawPhone}
  `;

  let ids = rows.map((r) => BigInt(r.LeadID));
  if (excludeLeadId !== null && excludeLeadId !== undefined) {
    const excludeBig = BigInt(excludeLeadId);
    ids = ids.filter((id) => id !== excludeBig);
  }

  if (ids.length === 0) return [];

  return prisma.lead.findMany({
    where: { LeadID: { in: ids } },
    select: {
      LeadID: true,
      FullName: true,
      Phone: true,
      Email: true,
      Source: true,
      Status: true,
      CreatedAt: true,
      Sales: {
        select: SALES_USER_SELECT,
      },
    },
    orderBy: { CreatedAt: 'asc' },
  });
}

async function findLeads({ where }) {
  const [items, grouped, salesUsers] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        Sales: { select: SALES_USER_SELECT },
        Student: {
          select: {
            StudentID: true,
            FullName: true,
            Status: true,
          },
        },
        Interactions: {
          orderBy: { InteractionAt: 'desc' },
          take: 1,
          select: {
            InteractionID: true,
            InteractionType: true,
            InteractionAt: true,
            Content: true,
            NextFollowUpAt: true,
          },
        },
        _count: {
          select: { Interactions: true },
        },
      },
      orderBy: [{ CreatedAt: 'desc' }, { LeadID: 'desc' }],
    }),
    prisma.lead.groupBy({
      by: ['Status'],
      where,
      _count: { LeadID: true },
    }),
    prisma.user.findMany({
      where: { Role: 'SALES', Status: 'ACTIVE' },
      select: SALES_USER_SELECT,
      orderBy: { FullName: 'asc' },
    }),
  ]);

  const countsByStatus = grouped.reduce((acc, row) => {
    acc[row.Status] = row._count.LeadID;
    return acc;
  }, {});

  return { items, countsByStatus, salesUsers };
}

async function findLeadDetailById(leadId) {
  return prisma.lead.findUnique({
    where: { LeadID: BigInt(leadId) },
    include: {
      Sales: { select: SALES_USER_SELECT },
      Interactions: {
        orderBy: [{ InteractionAt: 'desc' }, { InteractionID: 'desc' }],
        include: {
          Sales: { select: SALES_USER_SELECT },
        },
      },
      Student: {
        include: {
          Invoices: {
            orderBy: { IssuedAt: 'desc' },
            include: {
              Course: {
                select: {
                  CourseID: true,
                  CourseCode: true,
                  CourseName: true,
                },
              },
              Payments: {
                where: { Status: 'SUCCESS' },
                select: {
                  PaymentID: true,
                  Amount: true,
                  Method: true,
                  PaidAt: true,
                },
              },
            },
          },
        },
      },
    },
  });
}

async function findLeadBasicById(leadId) {
  return prisma.lead.findUnique({
    where: { LeadID: BigInt(leadId) },
    include: {
      Sales: { select: SALES_USER_SELECT },
      Student: { select: { StudentID: true, FullName: true } },
    },
  });
}

async function createLead(data) {
  return prisma.lead.create({
    data,
    include: {
      Sales: { select: SALES_USER_SELECT },
      _count: { select: { Interactions: true } },
    },
  });
}

async function updateLead(leadId, data) {
  return prisma.lead.update({
    where: { LeadID: BigInt(leadId) },
    data,
    include: {
      Sales: { select: SALES_USER_SELECT },
      Student: { select: { StudentID: true, FullName: true } },
      _count: { select: { Interactions: true } },
    },
  });
}

async function createInteractionAndAutoAdvance({
  leadId,
  interactionData,
  shouldAdvanceToContacted,
}) {
  return prisma.$transaction(async (tx) => {
    const interaction = await tx.interaction.create({
      data: interactionData,
      include: {
        Sales: { select: SALES_USER_SELECT },
      },
    });

    let updatedLeadStatus = null;
    if (shouldAdvanceToContacted) {
      const updated = await tx.lead.update({
        where: { LeadID: BigInt(leadId) },
        data: { Status: 'CONTACTED' },
        select: { Status: true },
      });
      updatedLeadStatus = updated.Status;
    }

    return { interaction, updatedLeadStatus };
  });
}

async function findActiveCourses() {
  return prisma.course.findMany({
    where: { Status: 'ACTIVE' },
    orderBy: { CourseCode: 'asc' },
  });
}

async function findCourseById(courseId) {
  return prisma.course.findUnique({
    where: { CourseID: BigInt(courseId) },
  });
}

async function findActiveAccountants() {
  return prisma.user.findMany({
    where: { Role: 'ACCOUNTANT', Status: 'ACTIVE' },
    select: { UserID: true },
  });
}

async function registerCourseFromLeadTx({
  leadId,
  salesId,
  assignSales,
  studentData,
  invoiceData,
  accountantIds,
  courseName,
}) {
  return prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: studentData,
    });

    const invoice = await tx.invoice.create({
      data: {
        ...invoiceData,
        StudentID: student.StudentID,
      },
      include: {
        Course: {
          select: {
            CourseID: true,
            CourseCode: true,
            CourseName: true,
          },
        },
        Student: {
          select: {
            StudentID: true,
            FullName: true,
            Phone: true,
          },
        },
      },
    });

    const leadUpdate = { Status: 'CONVERTED' };
    if (assignSales) {
      leadUpdate.SalesID = BigInt(salesId);
    }

    const lead = await tx.lead.update({
      where: { LeadID: BigInt(leadId) },
      data: leadUpdate,
      include: {
        Sales: { select: SALES_USER_SELECT },
      },
    });

    if (accountantIds.length > 0) {
      await tx.notification.createMany({
        data: accountantIds.map((accId) => ({
          UserID: accId,
          Channel: 'IN_APP',
          Title: 'Hóa đơn đăng ký khóa học mới',
          Message: `Học viên ${student.FullName} vừa đăng ký khóa ${courseName} (HĐ #${invoice.InvoiceID}, ${Number(
            invoice.TotalAmount
          ).toLocaleString('vi-VN')} VNĐ).`,
          RelatedEntity: 'Invoices',
          RelatedID: invoice.InvoiceID,
          Status: 'SENT',
          IsRead: false,
        })),
      });
    }

    return { lead, student, invoice };
  });
}

async function getSalesKpiRawData(salesId) {
  const salesBigId = BigInt(salesId);

  const [commissionSetting, leads, interactions, invoices, commissions] = await Promise.all([
    prisma.systemSetting.findUnique({
      where: { SettingKey: 'DEFAULT_COMMISSION_RATE' },
      select: { SettingValue: true },
    }),
    prisma.lead.findMany({
      where: { SalesID: salesBigId },
      select: {
        LeadID: true,
        FullName: true,
        Phone: true,
        Status: true,
        Source: true,
        CreatedAt: true,
        Student: {
          select: {
            StudentID: true,
            Invoices: {
              select: {
                InvoiceID: true,
                IssuedAt: true,
              },
              orderBy: { IssuedAt: 'asc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { CreatedAt: 'desc' },
    }),
    prisma.interaction.findMany({
      where: { SalesID: salesBigId },
      include: {
        Lead: {
          select: {
            LeadID: true,
            FullName: true,
            Phone: true,
            Status: true,
          },
        },
      },
      orderBy: { InteractionAt: 'desc' },
    }),
    prisma.invoice.findMany({
      where: { SalesID: salesBigId },
      include: {
        Student: {
          select: { StudentID: true, FullName: true, Phone: true },
        },
        Course: {
          select: { CourseID: true, CourseCode: true, CourseName: true },
        },
        Payments: {
          where: { Status: 'SUCCESS' },
          select: {
            PaymentID: true,
            Amount: true,
            Method: true,
            PaidAt: true,
            CreatedAt: true,
            CommissionID: true,
          },
        },
      },
      orderBy: { IssuedAt: 'desc' },
    }),
    prisma.commission.findMany({
      where: { SalesID: salesBigId },
      orderBy: { PeriodMonth: 'desc' },
    }),
  ]);

  return {
    defaultCommissionRate: commissionSetting ? Number(commissionSetting.SettingValue) : 8,
    leads,
    interactions,
    invoices,
    commissions,
  };
}

module.exports = {
  findLeadsByPhone,
  findLeads,
  findLeadDetailById,
  findLeadBasicById,
  createLead,
  updateLead,
  createInteractionAndAutoAdvance,
  findActiveCourses,
  findCourseById,
  findActiveAccountants,
  registerCourseFromLeadTx,
  getSalesKpiRawData,
};
