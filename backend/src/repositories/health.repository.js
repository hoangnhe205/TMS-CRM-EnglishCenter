const prisma = require('../config/prisma');

const EXPECTED_TABLES = [
  'Users',
  'Teachers',
  'Student_Parents',
  'Leads',
  'Interactions',
  'Students',
  'Courses',
  'Classes',
  'Rooms',
  'Schedules',
  'Enrollments',
  'Attendance',
  'Scores',
  'Invoices',
  'Payments',
  'Payroll',
  'Payroll_Details',
  'Commissions',
  'System_Settings',
  'Audit_Logs',
  'Student_Requests',
  'Teacher_Leave_Requests',
  'Refund_Requests',
  'Notifications',
];

function getWeekBounds(baseDate = new Date()) {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = start.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diff);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start.getTime());
  end.setDate(end.getDate() + 7);
  return { start, end };
}

async function checkDatabaseConnection() {
  const startTime = Date.now();
  const [serverInfo] = await prisma.$queryRaw`
    SELECT VERSION() AS version, DATABASE() AS dbName, NOW() AS serverTime
  `;

  const tableRows = await prisma.$queryRaw`
    SELECT table_name AS tableName
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations'
    ORDER BY table_name
  `;

  const latencyMs = Date.now() - startTime;
  const existingTables = tableRows.map((r) => r.tableName || r.TABLE_NAME);
  const existingSetLower = new Set(existingTables.map((t) => t.toLowerCase()));
  const missingTables = EXPECTED_TABLES.filter((t) => !existingSetLower.has(t.toLowerCase()));

  return {
    connected: true,
    latencyMs,
    version: serverInfo.version,
    database: serverInfo.dbName,
    serverTime: serverInfo.serverTime,
    expectedTablesCount: EXPECTED_TABLES.length,
    actualTablesCount: existingTables.length,
    allExpectedTablesPresent: missingTables.length === 0,
    missingTables,
    tables: existingTables,
  };
}

async function getSystemSummary() {
  const { start: weekStart, end: weekEnd } = getWeekBounds();

  const [
    usersTotal,
    rolesGrouped,
    teachersTotal,
    coursesTotal,
    roomsTotal,
    leadsTotal,
    leadsGrouped,
    studentsTotal,
    classesTotal,
    enrollmentsTotal,
    schedulesTotal,
    currentWeekSchedules,
    invoicesGrouped,
    paymentsSuccessAgg,
    auxiliaryCounts,
    demoAccounts,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.groupBy({ by: ['Role'], _count: { UserID: true } }),
    prisma.teacher.count(),
    prisma.course.count(),
    prisma.room.count(),
    prisma.lead.count(),
    prisma.lead.groupBy({ by: ['Status'], _count: { LeadID: true } }),
    prisma.student.count(),
    prisma.class.count(),
    prisma.enrollment.count(),
    prisma.schedule.count(),
    prisma.schedule.count({
      where: {
        StartAt: {
          gte: weekStart,
          lt: weekEnd,
        },
      },
    }),
    prisma.invoice.groupBy({
      by: ['Status'],
      _count: { InvoiceID: true },
      _sum: { TotalAmount: true },
    }),
    prisma.payment.aggregate({
      where: { Status: 'SUCCESS' },
      _sum: { Amount: true },
      _count: { PaymentID: true },
    }),
    Promise.all([
      prisma.systemSetting.count(),
      prisma.auditLog.count(),
      prisma.studentRequest.count(),
      prisma.teacherLeaveRequest.count(),
      prisma.refundRequest.count(),
      prisma.notification.count(),
    ]),
    prisma.user.findMany({
      where: {
        Username: {
          in: ['admin', 'director', 'sales', 'academic', 'teacher', 'accountant', 'student', 'parent'],
        },
      },
      select: {
        UserID: true,
        Username: true,
        FullName: true,
        Email: true,
        Phone: true,
        Role: true,
        Status: true,
      },
      orderBy: { UserID: 'asc' },
    }),
  ]);

  const rolesBreakdown = rolesGrouped.reduce((acc, row) => {
    acc[row.Role] = row._count.UserID;
    return acc;
  }, {});

  const leadsByStatus = leadsGrouped.reduce((acc, row) => {
    acc[row.Status] = row._count.LeadID;
    return acc;
  }, {});

  const invoicesByStatus = invoicesGrouped.reduce((acc, row) => {
    acc[row.Status] = {
      count: row._count.InvoiceID,
      totalAmount: Number(row._sum.TotalAmount || 0),
    };
    return acc;
  }, {});

  const invoicesTotal = invoicesGrouped.reduce((sum, row) => sum + row._count.InvoiceID, 0);

  return {
    counts: {
      users: usersTotal,
      rolesCount: Object.keys(rolesBreakdown).length,
      teachers: teachersTotal,
      courses: coursesTotal,
      rooms: roomsTotal,
      leads: leadsTotal,
      students: studentsTotal,
      classes: classesTotal,
      enrollments: enrollmentsTotal,
      schedulesTotal,
      currentWeekSchedules,
      invoicesTotal,
      paymentsSuccessCount: paymentsSuccessAgg._count.PaymentID,
      paymentsSuccessTotal: Number(paymentsSuccessAgg._sum.Amount || 0),
      systemSettings: auxiliaryCounts[0],
      auditLogs: auxiliaryCounts[1],
      studentRequests: auxiliaryCounts[2],
      teacherLeaveRequests: auxiliaryCounts[3],
      refundRequests: auxiliaryCounts[4],
      notifications: auxiliaryCounts[5],
    },
    rolesBreakdown,
    leadsByStatus,
    invoicesByStatus,
    currentWeekRange: {
      start: weekStart.toISOString(),
      end: weekEnd.toISOString(),
    },
    demoAccounts,
  };
}

module.exports = {
  EXPECTED_TABLES,
  checkDatabaseConnection,
  getSystemSummary,
};
