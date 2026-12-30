const prisma = require('../config/prisma');
const {
  EXPECTED_TABLES,
  checkDatabaseConnection,
  getSystemSummary,
} = require('../repositories/health.repository');

async function runCheck() {
  console.log('=====================================================');
  console.log('🔍 KIEM TRA KET NOI CO SO DU LIEU TMS-CRM (MySQL 8.0)');
  console.log('=====================================================');

  try {
    const db = await checkDatabaseConnection();

    console.log(`✅ Trang thai:      KET NOI THANH CONG (${db.latencyMs}ms)`);
    console.log(`🗄️  Database:       ${db.database}`);
    console.log(`⚙️  MySQL Version:  ${db.version}`);
    console.log(`🕒 Server Time:    ${new Date(db.serverTime).toLocaleString('vi-VN')}`);
    console.log(`📋 So luong bang:  ${db.actualTablesCount} / ${EXPECTED_TABLES.length} bang chuan`);

    if (!db.allExpectedTablesPresent) {
      console.error(`❌ THIEU BANG (${db.missingTables.length}): ${db.missingTables.join(', ')}`);
      process.exitCode = 1;
      return;
    }

    console.log('✅ Tat ca 18 bang loi + 6 bang phu tro (tong 24 bang) da ton tai!');

    const summary = await getSystemSummary();
    console.log('\n📊 SO LUONG DU LIEU MAU (SEEDED RECORDS):');
    console.table([
      { Nhom: 'Tai khoan & Nhan su', Bang: 'Users', SoLuong: summary.counts.users },
      { Nhom: 'Tai khoan & Nhan su', Bang: 'Teachers', SoLuong: summary.counts.teachers },
      { Nhom: 'CRM & Tuyen sinh', Bang: 'Leads', SoLuong: summary.counts.leads },
      { Nhom: 'CRM & Tuyen sinh', Bang: 'Students', SoLuong: summary.counts.students },
      { Nhom: 'Dao tao', Bang: 'Courses', SoLuong: summary.counts.courses },
      { Nhom: 'Dao tao', Bang: 'Rooms', SoLuong: summary.counts.rooms },
      { Nhom: 'Dao tao', Bang: 'Classes', SoLuong: summary.counts.classes },
      { Nhom: 'Dao tao', Bang: 'Enrollments', SoLuong: summary.counts.enrollments },
      { Nhom: 'Dao tao', Bang: 'Schedules (tong / tuan nay)', SoLuong: `${summary.counts.schedulesTotal} / ${summary.counts.currentWeekSchedules}` },
      { Nhom: 'Tai chinh', Bang: 'Invoices', SoLuong: summary.counts.invoicesTotal },
      { Nhom: 'Tai chinh', Bang: 'Payments (SUCCESS)', SoLuong: summary.counts.paymentsSuccessCount },
      { Nhom: 'Phu tro', Bang: 'System_Settings', SoLuong: summary.counts.systemSettings },
      { Nhom: 'Phu tro', Bang: 'Audit_Logs', SoLuong: summary.counts.auditLogs },
      { Nhom: 'Phu tro', Bang: 'Student_Requests', SoLuong: summary.counts.studentRequests },
      { Nhom: 'Phu tro', Bang: 'Teacher_Leave_Requests', SoLuong: summary.counts.teacherLeaveRequests },
      { Nhom: 'Phu tro', Bang: 'Refund_Requests', SoLuong: summary.counts.refundRequests },
      { Nhom: 'Phu tro', Bang: 'Notifications', SoLuong: summary.counts.notifications },
    ]);

    console.log('👥 Phan bo vai tro:', summary.rolesBreakdown);
    console.log('🧾 Hoa don theo trang thai:', summary.invoicesByStatus);
    console.log('💰 Tong da thu (SUCCESS):', `${summary.counts.paymentsSuccessTotal.toLocaleString('vi-VN')} VND`);
  } catch (err) {
    console.error('❌ KET NOI DATABASE THAT BAI!');
    console.error('   Chi tiet:', err.message);
    console.error('   Goi y: Chay "docker compose up -d" tai thu muc goc va kiem tra backend/.env');
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

runCheck();
