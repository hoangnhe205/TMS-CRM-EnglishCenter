const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

// Helpers for clean local-time dates relative to current execution date
function getMondayOfCurrentWeek(baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function atTime(date, hour, minute = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
  return d;
}

function dateOnly(date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

function formatYearMonth(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

async function resetDatabase() {
  const tablesInTruncateOrder = [
    'Notifications',
    'Refund_Requests',
    'Teacher_Leave_Requests',
    'Student_Requests',
    'Audit_Logs',
    'System_Settings',
    'Payroll_Details',
    'Payroll',
    'Payments',
    'Commissions',
    'Invoices',
    'Scores',
    'Attendance',
    'Enrollments',
    'Schedules',
    'Classes',
    'Rooms',
    'Courses',
    'Student_Parents',
    'Students',
    'Interactions',
    'Leads',
    'Teachers',
    'Users',
  ];

  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of tablesInTruncateOrder) {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
    }
  } finally {
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
  }
}

async function main() {
  console.log('🌱 Bat dau seed du lieu mau TMS-CRM Trung tam Tieng Anh...');

  await resetDatabase();

  const now = new Date();
  const currentMonday = getMondayOfCurrentWeek(now);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStr = formatYearMonth(prevMonthDate);

  const passwordHash = await bcrypt.hash('123456', 10);

  // =========================================================================
  // 1. USERS (Du 8 tai khoan cho 8 vai tro + nhan su/hoc vien/phu huynh phu)
  // =========================================================================
  const usersData = [
    // 8 primary demo accounts (1 per role)
    { Username: 'admin', FullName: 'Nguyễn Minh Quân', Email: 'admin@englishcenter.vn', Phone: '0901000001', Role: 'ADMIN' },
    { Username: 'director', FullName: 'Trần Hoàng Nam', Email: 'director@englishcenter.vn', Phone: '0901000002', Role: 'DIRECTOR' },
    { Username: 'sales', FullName: 'Lê Thu Hà', Email: 'sales@englishcenter.vn', Phone: '0901000003', Role: 'SALES' },
    { Username: 'academic', FullName: 'Phạm Thị Lan Anh', Email: 'academic@englishcenter.vn', Phone: '0901000004', Role: 'ACADEMIC' },
    { Username: 'teacher', FullName: 'Võ Quốc Bảo (IELTS 8.5)', Email: 'teacher@englishcenter.vn', Phone: '0901000005', Role: 'TEACHER' },
    { Username: 'accountant', FullName: 'Đặng Ngọc Mai', Email: 'accountant@englishcenter.vn', Phone: '0901000006', Role: 'ACCOUNTANT' },
    { Username: 'student', FullName: 'Nguyễn Gia Huy', Email: 'student@englishcenter.vn', Phone: '0902000001', Role: 'STUDENT' },
    { Username: 'parent', FullName: 'Nguyễn Văn Hùng', Email: 'parent@englishcenter.vn', Phone: '0903000001', Role: 'PARENT' },
    // Additional accounts for realistic multi-user demo
    { Username: 'sales2', FullName: 'Trịnh Khánh Linh', Email: 'sales2@englishcenter.vn', Phone: '0901000007', Role: 'SALES' },
    { Username: 'teacher2', FullName: 'Bùi Thanh Tùng (TOEIC 990)', Email: 'teacher2@englishcenter.vn', Phone: '0901000008', Role: 'TEACHER' },
    { Username: 'teacher3', FullName: 'Hoàng Mỹ Duyên (TESOL)', Email: 'teacher3@englishcenter.vn', Phone: '0901000009', Role: 'TEACHER' },
    { Username: 'student2', FullName: 'Nguyễn Bảo An', Email: 'student2@englishcenter.vn', Phone: '0902000002', Role: 'STUDENT' },
    { Username: 'student3', FullName: 'Trần Đức Minh', Email: 'student3@englishcenter.vn', Phone: '0902000003', Role: 'STUDENT' },
    { Username: 'student4', FullName: 'Lê Ngọc Phương', Email: 'student4@englishcenter.vn', Phone: '0902000004', Role: 'STUDENT' },
    { Username: 'parent2', FullName: 'Trần Thị Bích Ngọc', Email: 'parent2@englishcenter.vn', Phone: '0903000002', Role: 'PARENT' },
  ];

  const usersByUsername = {};
  for (const u of usersData) {
    usersByUsername[u.Username] = await prisma.user.create({
      data: {
        ...u,
        PasswordHash: passwordHash,
        Status: 'ACTIVE',
      },
    });
  }

  // =========================================================================
  // 2. TEACHERS (3 giao vien)
  // =========================================================================
  const teacher1 = await prisma.teacher.create({
    data: {
      UserID: usersByUsername.teacher.UserID,
      Specialization: 'IELTS Academic & Writing',
      HourlyRate: 350000,
      EmploymentStatus: 'ACTIVE',
      JoinedAt: dateOnly(new Date(2024, 2, 1)),
    },
  });

  const teacher2 = await prisma.teacher.create({
    data: {
      UserID: usersByUsername.teacher2.UserID,
      Specialization: 'TOEIC 4 kỹ năng & Tiếng Anh thương mại',
      HourlyRate: 300000,
      EmploymentStatus: 'ACTIVE',
      JoinedAt: dateOnly(new Date(2024, 5, 15)),
    },
  });

  const teacher3 = await prisma.teacher.create({
    data: {
      UserID: usersByUsername.teacher3.UserID,
      Specialization: 'Giao tiếp phản xạ & Cambridge thiếu nhi',
      HourlyRate: 280000,
      EmploymentStatus: 'ACTIVE',
      JoinedAt: dateOnly(new Date(2025, 0, 10)),
    },
  });

  // =========================================================================
  // 3. COURSES (5 khoa hoc)
  // =========================================================================
  const coursesData = [
    {
      CourseCode: 'IELTS-FND',
      CourseName: 'IELTS Foundation (3.5 - 4.5)',
      Description: 'Xây dựng nền tảng ngữ pháp, từ vựng học thuật và phát âm chuẩn cho người mới bắt đầu luyện IELTS.',
      TuitionFee: 6500000,
      TotalSessions: 24,
      DurationHours: 2.0,
      RateFactor: 1.1,
      Status: 'ACTIVE',
    },
    {
      CourseCode: 'IELTS-INT',
      CourseName: 'IELTS Intensive (6.0 - 7.0+)',
      Description: 'Luyện chuyên sâu 4 kỹ năng Nghe - Nói - Đọc - Viết với chiến thuật làm bài thi thực chiến.',
      TuitionFee: 9200000,
      TotalSessions: 30,
      DurationHours: 2.0,
      RateFactor: 1.25,
      Status: 'ACTIVE',
    },
    {
      CourseCode: 'TOEIC-650',
      CourseName: 'TOEIC Listening & Reading 650+',
      Description: 'Khóa học luyện đề trọng tâm đạt mục tiêu 650+ phục vụ tốt nghiệp và đi làm.',
      TuitionFee: 4800000,
      TotalSessions: 24,
      DurationHours: 1.5,
      RateFactor: 1.0,
      Status: 'ACTIVE',
    },
    {
      CourseCode: 'COMM-B1',
      CourseName: 'Tiếng Anh Giao Tiếp Phản Xạ B1',
      Description: 'Thực hành giao tiếp tình huống công sở và đời sống, sửa phát âm và tăng tự tin nói tiếng Anh.',
      TuitionFee: 5200000,
      TotalSessions: 20,
      DurationHours: 1.5,
      RateFactor: 1.0,
      Status: 'ACTIVE',
    },
    {
      CourseCode: 'KIDS-MOV',
      CourseName: 'Tiếng Anh Thiếu Nhi Cambridge Movers',
      Description: 'Chương trình học qua tương tác, trò chơi và dự án nhỏ dành cho học sinh 8 - 11 tuổi.',
      TuitionFee: 4200000,
      TotalSessions: 24,
      DurationHours: 1.5,
      RateFactor: 0.95,
      Status: 'ACTIVE',
    },
  ];

  const courses = {};
  for (const c of coursesData) {
    courses[c.CourseCode] = await prisma.course.create({ data: c });
  }

  // =========================================================================
  // 4. ROOMS (4 phong hoc)
  // =========================================================================
  const roomA101 = await prisma.room.create({
    data: { RoomName: 'Phòng A101', Location: 'Cơ sở 1 - Quận 1', RoomType: 'PHYSICAL', Capacity: 16, Status: 'AVAILABLE' },
  });
  const roomA102 = await prisma.room.create({
    data: { RoomName: 'Phòng A102', Location: 'Cơ sở 1 - Quận 1', RoomType: 'PHYSICAL', Capacity: 20, Status: 'AVAILABLE' },
  });
  const roomB201 = await prisma.room.create({
    data: { RoomName: 'Phòng B201', Location: 'Cơ sở 2 - Bình Thạnh', RoomType: 'PHYSICAL', Capacity: 15, Status: 'AVAILABLE' },
  });
  const roomZoom = await prisma.room.create({
    data: { RoomName: 'Zoom Room 01', Location: 'Trực tuyến', RoomType: 'ONLINE', Capacity: 30, Status: 'AVAILABLE' },
  });

  // =========================================================================
  // 5. LEADS (10 Lead) + INTERACTIONS (8 tuong tac)
  // =========================================================================
  const leadsData = [
    { FullName: 'Ngô Thanh Phong', Phone: '0911000101', Email: 'phong.ngo@gmail.com', Source: 'FACEBOOK', Status: 'NEW', SalesID: usersByUsername.sales.UserID },
    { FullName: 'Vũ Thị Hạnh', Phone: '0911000102', Email: 'hanh.vu@gmail.com', Source: 'ZALO', Status: 'NEW', SalesID: usersByUsername.sales2.UserID },
    { FullName: 'Đỗ Quang Vinh', Phone: '0911000103', Email: 'vinh.do@gmail.com', Source: 'WEBSITE', Status: 'CONTACTED', SalesID: usersByUsername.sales.UserID },
    { FullName: 'Phan Ngọc Trâm', Phone: '0911000104', Email: 'tram.phan@gmail.com', Source: 'REFERRAL', Status: 'CONTACTED', SalesID: usersByUsername.sales.UserID },
    { FullName: 'Huỳnh Tấn Đạt', Phone: '0911000105', Email: 'dat.huynh@gmail.com', Source: 'FACEBOOK', Status: 'CONTACTED', SalesID: usersByUsername.sales2.UserID },
    { FullName: 'Lý Thảo Vy', Phone: '0911000106', Email: 'vy.ly@gmail.com', Source: 'WALK_IN', Status: 'QUALIFIED', SalesID: usersByUsername.sales.UserID },
    { FullName: 'Dương Minh Khôi', Phone: '0911000107', Email: 'khoi.duong@gmail.com', Source: 'WEBSITE', Status: 'QUALIFIED', SalesID: usersByUsername.sales2.UserID },
    { FullName: 'Trương Hoàng Yến', Phone: '0911000108', Email: 'yen.truong@gmail.com', Source: 'ZALO', Status: 'CONVERTED', SalesID: usersByUsername.sales.UserID },
    { FullName: 'Châu Gia Khánh', Phone: '0911000109', Email: 'khanh.chau@gmail.com', Source: 'REFERRAL', Status: 'CONVERTED', SalesID: usersByUsername.sales2.UserID },
    { FullName: 'Mai Anh Tuấn', Phone: '0911000110', Email: 'tuan.mai@gmail.com', Source: 'OTHER', Status: 'LOST', SalesID: usersByUsername.sales2.UserID },
  ];

  const leads = [];
  for (let i = 0; i < leadsData.length; i++) {
    leads.push(
      await prisma.lead.create({
        data: {
          ...leadsData[i],
          CreatedAt: addDays(now, -20 + i * 2),
        },
      })
    );
  }

  await prisma.interaction.createMany({
    data: [
      { LeadID: leads[2].LeadID, SalesID: usersByUsername.sales.UserID, InteractionType: 'CALL', InteractionAt: addDays(now, -6), Content: 'Gọi tư vấn lộ trình TOEIC 650+, khách hẹn kiểm tra đầu vào cuối tuần.', NextFollowUpAt: addDays(now, 1) },
      { LeadID: leads[3].LeadID, SalesID: usersByUsername.sales.UserID, InteractionType: 'MESSAGE', InteractionAt: addDays(now, -4), Content: 'Đã gửi bảng học phí và lịch khai giảng IELTS Foundation qua Zalo.', NextFollowUpAt: addDays(now, 2) },
      { LeadID: leads[4].LeadID, SalesID: usersByUsername.sales2.UserID, InteractionType: 'EMAIL', InteractionAt: addDays(now, -5), Content: 'Gửi tài liệu tham khảo khóa Giao tiếp phản xạ B1.', NextFollowUpAt: addDays(now, 1) },
      { LeadID: leads[5].LeadID, SalesID: usersByUsername.sales.UserID, InteractionType: 'MEETING', InteractionAt: addDays(now, -2), Content: 'Test đầu vào đạt band 4.5, phù hợp lớp IELTS-FND-K2601.', NextFollowUpAt: addDays(now, 1) },
      { LeadID: leads[6].LeadID, SalesID: usersByUsername.sales2.UserID, InteractionType: 'CALL', InteractionAt: addDays(now, -1), Content: 'Khách đồng ý học thử 1 buổi online, cân nhắc ưu đãi đăng ký sớm.', NextFollowUpAt: addDays(now, 2) },
      { LeadID: leads[7].LeadID, SalesID: usersByUsername.sales.UserID, InteractionType: 'MEETING', InteractionAt: addDays(now, -12), Content: 'Tư vấn trực tiếp và hoàn tất thủ tục đăng ký khóa IELTS Intensive.', NextFollowUpAt: null },
      { LeadID: leads[8].LeadID, SalesID: usersByUsername.sales2.UserID, InteractionType: 'CALL', InteractionAt: addDays(now, -10), Content: 'Chốt đăng ký TOEIC 650+ theo giới thiệu từ bạn học.', NextFollowUpAt: null },
      { LeadID: leads[9].LeadID, SalesID: usersByUsername.sales2.UserID, InteractionType: 'CALL', InteractionAt: addDays(now, -8), Content: 'Khách báo chưa sắp xếp được lịch tối, hẹn lại sau 3 tháng.', NextFollowUpAt: null },
    ],
  });

  // =========================================================================
  // 6. STUDENTS (15 hoc vien) + STUDENT_PARENTS (3 lien ket)
  // =========================================================================
  const studentsData = [
    { FullName: 'Nguyễn Gia Huy', DateOfBirth: new Date(2005, 4, 12), Phone: '0902000001', GuardianPhone: '0903000001', Status: 'ACTIVE', UserID: usersByUsername.student.UserID, LeadID: null },
    { FullName: 'Nguyễn Bảo An', DateOfBirth: new Date(2009, 7, 20), Phone: '0902000002', GuardianPhone: '0903000001', Status: 'ACTIVE', UserID: usersByUsername.student2.UserID, LeadID: null },
    { FullName: 'Trần Đức Minh', DateOfBirth: new Date(2004, 1, 8), Phone: '0902000003', GuardianPhone: '0903000002', Status: 'ACTIVE', UserID: usersByUsername.student3.UserID, LeadID: null },
    { FullName: 'Lê Ngọc Phương', DateOfBirth: new Date(2003, 10, 15), Phone: '0902000004', GuardianPhone: '0903000004', Status: 'ACTIVE', UserID: usersByUsername.student4.UserID, LeadID: null },
    { FullName: 'Trương Hoàng Yến', DateOfBirth: new Date(2002, 3, 25), Phone: '0911000108', GuardianPhone: '0903000005', Status: 'ACTIVE', UserID: null, LeadID: leads[7].LeadID },
    { FullName: 'Châu Gia Khánh', DateOfBirth: new Date(2004, 8, 30), Phone: '0911000109', GuardianPhone: '0903000006', Status: 'ACTIVE', UserID: null, LeadID: leads[8].LeadID },
    { FullName: 'Phạm Quốc Huy', DateOfBirth: new Date(2001, 5, 11), Phone: '0902000007', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Võ Thị Kim Chi', DateOfBirth: new Date(2005, 11, 2), Phone: '0902000008', GuardianPhone: '0903000008', Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Đinh Tuấn Kiệt', DateOfBirth: new Date(2000, 2, 19), Phone: '0902000009', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Bùi Hoàng Nam', DateOfBirth: new Date(2003, 6, 7), Phone: '0902000010', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Hoàng Thanh Trúc', DateOfBirth: new Date(1999, 9, 14), Phone: '0902000011', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Nguyễn Thảo My', DateOfBirth: new Date(2002, 0, 28), Phone: '0902000012', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Lê Minh Trí', DateOfBirth: new Date(2004, 4, 3), Phone: '0902000013', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
    { FullName: 'Trần Khánh Vy', DateOfBirth: new Date(2001, 10, 22), Phone: '0902000014', GuardianPhone: null, Status: 'PAUSED', UserID: null, LeadID: null },
    { FullName: 'Phạm Anh Khoa', DateOfBirth: new Date(2003, 7, 17), Phone: '0902000015', GuardianPhone: null, Status: 'ACTIVE', UserID: null, LeadID: null },
  ];

  const students = [];
  for (const s of studentsData) {
    students.push(
      await prisma.student.create({
        data: {
          ...s,
          DateOfBirth: dateOnly(s.DateOfBirth),
        },
      })
    );
  }

  // parent linked to 2 students for multi-child dropdown demo
  await prisma.studentParent.createMany({
    data: [
      { StudentID: students[0].StudentID, ParentUserID: usersByUsername.parent.UserID, Relationship: 'FATHER', IsPrimary: true },
      { StudentID: students[1].StudentID, ParentUserID: usersByUsername.parent.UserID, Relationship: 'FATHER', IsPrimary: false },
      { StudentID: students[2].StudentID, ParentUserID: usersByUsername.parent2.UserID, Relationship: 'MOTHER', IsPrimary: true },
    ],
  });

  // =========================================================================
  // 7. CLASSES (4 lop hoc)
  // =========================================================================
  const classStart = dateOnly(addDays(currentMonday, -28));
  const classEnd = dateOnly(addDays(currentMonday, 60));

  const class1 = await prisma.class.create({
    data: { CourseID: courses['IELTS-FND'].CourseID, TeacherID: teacher1.TeacherID, ClassCode: 'IELTS-FND-K2601', StartDate: classStart, EndDate: classEnd, MaxStudents: 15, Status: 'OPEN' },
  });
  const class2 = await prisma.class.create({
    data: { CourseID: courses['IELTS-INT'].CourseID, TeacherID: teacher1.TeacherID, ClassCode: 'IELTS-INT-K2601', StartDate: classStart, EndDate: dateOnly(addDays(currentMonday, 75)), MaxStudents: 12, Status: 'OPEN' },
  });
  const class3 = await prisma.class.create({
    data: { CourseID: courses['TOEIC-650'].CourseID, TeacherID: teacher2.TeacherID, ClassCode: 'TOEIC-650-K2601', StartDate: classStart, EndDate: classEnd, MaxStudents: 18, Status: 'OPEN' },
  });
  const class4 = await prisma.class.create({
    data: { CourseID: courses['COMM-B1'].CourseID, TeacherID: teacher3.TeacherID, ClassCode: 'COMM-B1-K2601', StartDate: classStart, EndDate: classEnd, MaxStudents: 14, Status: 'OPEN' },
  });

  // =========================================================================
  // 8. ENROLLMENTS (15 dang ky: 12 ACTIVE, 2 PENDING, 1 PAUSED)
  // =========================================================================
  const enrollmentSpecs = [
    // Class 1: IELTS-FND-K2601 (4 students)
    { student: students[0], cls: class1, course: courses['IELTS-FND'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[1], cls: class1, course: courses['IELTS-FND'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[6], cls: class1, course: courses['IELTS-FND'], status: 'ACTIVE', sales: usersByUsername.sales2 },
    { student: students[7], cls: class1, course: courses['IELTS-FND'], status: 'PENDING', sales: usersByUsername.sales },
    // Class 2: IELTS-INT-K2601 (4 students)
    { student: students[2], cls: class2, course: courses['IELTS-INT'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[4], cls: class2, course: courses['IELTS-INT'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[8], cls: class2, course: courses['IELTS-INT'], status: 'ACTIVE', sales: usersByUsername.sales2 },
    { student: students[13], cls: class2, course: courses['IELTS-INT'], status: 'PAUSED', sales: usersByUsername.sales },
    // Class 3: TOEIC-650-K2601 (4 students)
    { student: students[3], cls: class3, course: courses['TOEIC-650'], status: 'ACTIVE', sales: usersByUsername.sales2 },
    { student: students[5], cls: class3, course: courses['TOEIC-650'], status: 'ACTIVE', sales: usersByUsername.sales2 },
    { student: students[9], cls: class3, course: courses['TOEIC-650'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[14], cls: class3, course: courses['TOEIC-650'], status: 'PENDING', sales: usersByUsername.sales2 },
    // Class 4: COMM-B1-K2601 (3 students)
    { student: students[10], cls: class4, course: courses['COMM-B1'], status: 'ACTIVE', sales: usersByUsername.sales },
    { student: students[11], cls: class4, course: courses['COMM-B1'], status: 'ACTIVE', sales: usersByUsername.sales2 },
    { student: students[12], cls: class4, course: courses['COMM-B1'], status: 'ACTIVE', sales: usersByUsername.sales },
  ];

  const enrollments = [];
  for (let i = 0; i < enrollmentSpecs.length; i++) {
    const spec = enrollmentSpecs[i];
    enrollments.push(
      await prisma.enrollment.create({
        data: {
          StudentID: spec.student.StudentID,
          ClassID: spec.cls.ClassID,
          EnrolledAt: addDays(now, -25 + i),
          Status: spec.status,
          LeftAt: spec.status === 'PAUSED' ? addDays(now, -3) : null,
        },
      })
    );
  }

  // =========================================================================
  // 9. SCHEDULES (16 buoi: 4 buoi tuan truoc DONE + 12 buoi tuan hien tai)
  // Khong trung phong (RoomID) va khong trung giao vien (TeacherID)
  // =========================================================================
  const prevMonday = addDays(currentMonday, -7);

  // Past-week DONE sessions (used for attendance, scores, and unbilled payroll)
  const pastSessionsData = [
    // Class 1 (Teacher 1, Room A101)
    { ClassID: class1.ClassID, RoomID: roomA101.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(prevMonday, 0), 18, 0), EndAt: atTime(addDays(prevMonday, 0), 20, 0), SessionType: 'REGULAR', Status: 'DONE' },
    // Class 2 (Teacher 1, Room A102)
    { ClassID: class2.ClassID, RoomID: roomA102.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(prevMonday, 1), 18, 0), EndAt: atTime(addDays(prevMonday, 1), 20, 0), SessionType: 'REGULAR', Status: 'DONE' },
    // Class 3 (Teacher 2, Room B201)
    { ClassID: class3.ClassID, RoomID: roomB201.RoomID, TeacherID: teacher2.TeacherID, StartAt: atTime(addDays(prevMonday, 2), 18, 30), EndAt: atTime(addDays(prevMonday, 2), 20, 0), SessionType: 'REGULAR', Status: 'DONE' },
    // Class 4 (Teacher 3, Zoom Room 01)
    { ClassID: class4.ClassID, RoomID: roomZoom.RoomID, TeacherID: teacher3.TeacherID, StartAt: atTime(addDays(prevMonday, 3), 19, 0), EndAt: atTime(addDays(prevMonday, 3), 20, 30), SessionType: 'REGULAR', Status: 'DONE' },
  ];

  // Current week: 12 conflict-free sessions across Mon-Sun
  const currentWeekSessionsData = [
    // Class 1: Mon / Wed / Fri 18:00-20:00 (Teacher 1, Room A101)
    { ClassID: class1.ClassID, RoomID: roomA101.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 0), 18, 0), EndAt: atTime(addDays(currentMonday, 0), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class1.ClassID, RoomID: roomA101.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 2), 18, 0), EndAt: atTime(addDays(currentMonday, 2), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class1.ClassID, RoomID: roomA101.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 4), 18, 0), EndAt: atTime(addDays(currentMonday, 4), 20, 0), SessionType: 'REGULAR' },
    // Class 2: Tue / Thu 18:00-20:00 & Sat 09:00-11:00 (Teacher 1, Room A102)
    { ClassID: class2.ClassID, RoomID: roomA102.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 1), 18, 0), EndAt: atTime(addDays(currentMonday, 1), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class2.ClassID, RoomID: roomA102.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 3), 18, 0), EndAt: atTime(addDays(currentMonday, 3), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class2.ClassID, RoomID: roomA102.RoomID, TeacherID: teacher1.TeacherID, StartAt: atTime(addDays(currentMonday, 5), 9, 0), EndAt: atTime(addDays(currentMonday, 5), 11, 0), SessionType: 'REGULAR' },
    // Class 3: Mon / Wed / Fri 18:30-20:00 (Teacher 2, Room B201)
    { ClassID: class3.ClassID, RoomID: roomB201.RoomID, TeacherID: teacher2.TeacherID, StartAt: atTime(addDays(currentMonday, 0), 18, 30), EndAt: atTime(addDays(currentMonday, 0), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class3.ClassID, RoomID: roomB201.RoomID, TeacherID: teacher2.TeacherID, StartAt: atTime(addDays(currentMonday, 2), 18, 30), EndAt: atTime(addDays(currentMonday, 2), 20, 0), SessionType: 'REGULAR' },
    { ClassID: class3.ClassID, RoomID: roomB201.RoomID, TeacherID: teacher2.TeacherID, StartAt: atTime(addDays(currentMonday, 4), 18, 30), EndAt: atTime(addDays(currentMonday, 4), 20, 0), SessionType: 'REGULAR' },
    // Class 4: Tue / Thu 19:00-20:30 & Sun 10:00-11:30 (Teacher 3, Zoom Room 01)
    { ClassID: class4.ClassID, RoomID: roomZoom.RoomID, TeacherID: teacher3.TeacherID, StartAt: atTime(addDays(currentMonday, 1), 19, 0), EndAt: atTime(addDays(currentMonday, 1), 20, 30), SessionType: 'REGULAR' },
    { ClassID: class4.ClassID, RoomID: roomZoom.RoomID, TeacherID: teacher3.TeacherID, StartAt: atTime(addDays(currentMonday, 3), 19, 0), EndAt: atTime(addDays(currentMonday, 3), 20, 30), SessionType: 'REGULAR' },
    { ClassID: class4.ClassID, RoomID: roomZoom.RoomID, TeacherID: teacher3.TeacherID, StartAt: atTime(addDays(currentMonday, 6), 10, 0), EndAt: atTime(addDays(currentMonday, 6), 11, 30), SessionType: 'MAKEUP' },
  ].map((s) => ({
    ...s,
    Status: s.EndAt < now ? 'DONE' : 'SCHEDULED',
  }));

  const pastSchedules = [];
  for (const s of pastSessionsData) {
    pastSchedules.push(await prisma.schedule.create({ data: s }));
  }

  const currentWeekSchedules = [];
  for (const s of currentWeekSessionsData) {
    currentWeekSchedules.push(await prisma.schedule.create({ data: s }));
  }

  // Also add 1 previous-month DONE session for historical Payroll snapshot
  const prevMonthSession = await prisma.schedule.create({
    data: {
      ClassID: class1.ClassID,
      RoomID: roomA101.RoomID,
      TeacherID: teacher1.TeacherID,
      StartAt: atTime(new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 20), 18, 0),
      EndAt: atTime(new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 20), 20, 0),
      SessionType: 'REGULAR',
      Status: 'DONE',
    },
  });

  // =========================================================================
  // 10. ATTENDANCE & SCORES
  // =========================================================================
  const classMembers = {
    [class1.ClassID.toString()]: [students[0], students[1], students[6]],
    [class2.ClassID.toString()]: [students[2], students[4], students[8]],
    [class3.ClassID.toString()]: [students[3], students[5], students[9]],
    [class4.ClassID.toString()]: [students[10], students[11], students[12]],
  };

  const teacherUserByClass = {
    [class1.ClassID.toString()]: usersByUsername.teacher.UserID,
    [class2.ClassID.toString()]: usersByUsername.teacher.UserID,
    [class3.ClassID.toString()]: usersByUsername.teacher2.UserID,
    [class4.ClassID.toString()]: usersByUsername.teacher3.UserID,
  };

  const attendanceStatuses = ['PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'EXCUSED', 'PRESENT', 'ABSENT'];
  let attIdx = 0;

  const doneSchedules = [
    ...pastSchedules,
    ...currentWeekSchedules.filter((s) => s.Status === 'DONE'),
  ];

  for (const sch of doneSchedules) {
    const members = classMembers[sch.ClassID.toString()] || [];
    const markerId = teacherUserByClass[sch.ClassID.toString()];
    for (const st of members) {
      const status = attendanceStatuses[attIdx % attendanceStatuses.length];
      attIdx++;
      await prisma.attendance.create({
        data: {
          ScheduleID: sch.ScheduleID,
          StudentID: st.StudentID,
          Status: status,
          Note: status === 'LATE' ? 'Đi trễ 10 phút' : status === 'EXCUSED' ? 'Xin phép trước giờ học' : status === 'ABSENT' ? 'Vắng không phép' : null,
          MarkedBy: markerId,
          MarkedAt: sch.EndAt,
        },
      });
    }
  }

  await prisma.score.createMany({
    data: [
      { ClassID: class1.ClassID, StudentID: students[0].StudentID, AssessmentType: 'QUIZ', AssessmentName: 'Vocabulary Unit 1-2', ScoreValue: 8.5, ExamDate: dateOnly(addDays(now, -10)), Comment: 'Nắm vững từ vựng học thuật, phát âm rõ.', GradedBy: teacher1.TeacherID },
      { ClassID: class1.ClassID, StudentID: students[0].StudentID, AssessmentType: 'MIDTERM', AssessmentName: 'Mini IELTS Mock Test', ScoreValue: 7.0, ExamDate: dateOnly(addDays(now, -3)), Comment: 'Cần cải thiện tốc độ Reading Passage 3.', GradedBy: teacher1.TeacherID },
      { ClassID: class1.ClassID, StudentID: students[1].StudentID, AssessmentType: 'QUIZ', AssessmentName: 'Vocabulary Unit 1-2', ScoreValue: 9.0, ExamDate: dateOnly(addDays(now, -10)), Comment: 'Rất tích cực phát biểu trên lớp.', GradedBy: teacher1.TeacherID },
      { ClassID: class1.ClassID, StudentID: students[6].StudentID, AssessmentType: 'MIDTERM', AssessmentName: 'Mini IELTS Mock Test', ScoreValue: 6.5, ExamDate: dateOnly(addDays(now, -3)), Comment: 'Tiến bộ đều, chú ý ngữ pháp câu phức.', GradedBy: teacher1.TeacherID },
      { ClassID: class2.ClassID, StudentID: students[2].StudentID, AssessmentType: 'MIDTERM', AssessmentName: 'Writing Task 1 & 2 Check', ScoreValue: 7.5, ExamDate: dateOnly(addDays(now, -5)), Comment: 'Bố cục rõ ràng, lập luận chặt chẽ.', GradedBy: teacher1.TeacherID },
      { ClassID: class2.ClassID, StudentID: students[4].StudentID, AssessmentType: 'QUIZ', AssessmentName: 'Listening Practice Test 1', ScoreValue: 8.0, ExamDate: dateOnly(addDays(now, -4)), Comment: 'Bắt ý tốt ở Section 3 và 4.', GradedBy: teacher1.TeacherID },
      { ClassID: class3.ClassID, StudentID: students[3].StudentID, AssessmentType: 'MIDTERM', AssessmentName: 'TOEIC Mock Test #1', ScoreValue: 7.8, ExamDate: dateOnly(addDays(now, -6)), Comment: 'Tương đương ~640 điểm, rất sát mục tiêu.', GradedBy: teacher2.TeacherID },
      { ClassID: class3.ClassID, StudentID: students[5].StudentID, AssessmentType: 'QUIZ', AssessmentName: 'Part 5 Grammar Drill', ScoreValue: 8.2, ExamDate: dateOnly(addDays(now, -2)), Comment: 'Xử lý nhanh câu hỏi từ loại.', GradedBy: teacher2.TeacherID },
      { ClassID: class4.ClassID, StudentID: students[10].StudentID, AssessmentType: 'QUIZ', AssessmentName: 'Speaking Roleplay #1', ScoreValue: 8.8, ExamDate: dateOnly(addDays(now, -4)), Comment: 'Phản xạ tự nhiên, tự tin giao tiếp.', GradedBy: teacher3.TeacherID },
    ],
  });

  // =========================================================================
  // 11. INVOICES (15 hoa don: 8 PAID, 4 PARTIAL, 3 UNPAID) & PAYMENTS
  // =========================================================================
  const invoiceConfigs = [
    // 8 PAID (distributed across the last 5 months for realistic monthly revenue chart)
    { idx: 6, status: 'PAID', discount: 500000, promo: 'EARLY500', dueOffset: -120, paidMonthsAgo: 4, paidDay: 15, method: 'VIETQR' },
    { idx: 1, status: 'PAID', discount: 0, promo: null, dueOffset: -90, paidMonthsAgo: 3, paidDay: 12, method: 'BANK_TRANSFER' },
    { idx: 2, status: 'PAID', discount: 500000, promo: 'IELTS26', dueOffset: -60, paidMonthsAgo: 2, paidDay: 8, method: 'VNPAY' },
    { idx: 4, status: 'PAID', discount: 0, promo: null, dueOffset: -55, paidMonthsAgo: 2, paidDay: 22, method: 'MOMO' },
    { idx: 5, status: 'PAID', discount: 300000, promo: 'REF300', dueOffset: -35, paidMonthsAgo: 1, paidDay: 10, method: 'CASH' },
    { idx: 8, status: 'PAID', discount: 0, promo: null, dueOffset: -30, paidMonthsAgo: 1, paidDay: 24, method: 'VIETQR' },
    { idx: 9, status: 'PAID', discount: 0, promo: null, dueOffset: -8, paidMonthsAgo: 0, paidDay: Math.max(1, now.getDate() - 5), method: 'BANK_TRANSFER' },
    { idx: 12, status: 'PAID', discount: 200000, promo: 'WELCOME200', dueOffset: -3, paidMonthsAgo: 0, paidDay: Math.max(1, now.getDate() - 2), method: 'VNPAY' },
    // 4 PARTIAL (idx: 0 = Nguyen Gia Huy so student/parent demo can test online VietQR payment immediately!)
    { idx: 0, status: 'PARTIAL', discount: 500000, promo: 'EARLY500', dueOffset: 5, method: 'CASH', payRatio: 0.5 },
    { idx: 10, status: 'PARTIAL', discount: 300000, promo: 'EARLY300', dueOffset: 7, method: 'VIETQR', payRatio: 0.5 },
    { idx: 13, status: 'PARTIAL', discount: 0, promo: null, dueOffset: -2, method: 'BANK_TRANSFER', payRatio: 0.6 },
    { idx: 14, status: 'PARTIAL', discount: 0, promo: null, dueOffset: 10, method: 'MOMO', payRatio: 0.5 },
    // 3 UNPAID (2 overdue + 1 upcoming)
    { idx: 3, status: 'UNPAID', discount: 0, promo: null, dueOffset: -5 },
    { idx: 7, status: 'UNPAID', discount: 0, promo: null, dueOffset: -3 },
    { idx: 11, status: 'UNPAID', discount: 0, promo: null, dueOffset: 14 },
  ];

  const invoicesByIdx = {};
  let txSeq = 1001;

  for (const cfg of invoiceConfigs) {
    const spec = enrollmentSpecs[cfg.idx];
    const enrollment = enrollments[cfg.idx];
    const gross = Number(spec.course.TuitionFee);
    const discount = cfg.discount;
    const total = gross - discount;

    const paidDate =
      cfg.status === 'PAID'
        ? new Date(now.getFullYear(), now.getMonth() - cfg.paidMonthsAgo, cfg.paidDay, 10, 30, 0)
        : null;
    const issuedDate = paidDate
      ? addDays(paidDate, -3)
      : addDays(now, -20 + (cfg.idx % 10));

    const inv = await prisma.invoice.create({
      data: {
        StudentID: spec.student.StudentID,
        CourseID: spec.course.CourseID,
        EnrollmentID: enrollment.EnrollmentID,
        GrossAmount: gross,
        DiscountAmount: discount,
        PromoCode: cfg.promo,
        TotalAmount: total,
        DueDate: dateOnly(addDays(now, cfg.dueOffset)),
        Status: cfg.status,
        IssuedAt: issuedDate,
        SalesID: spec.sales.UserID,
      },
    });
    invoicesByIdx[cfg.idx] = inv;

    if (cfg.status === 'PAID') {
      await prisma.payment.create({
        data: {
          InvoiceID: inv.InvoiceID,
          CommissionID: null, // kept NULL so commission settlement can pick these up
          Amount: total,
          Method: cfg.method,
          TransactionCode: `TX-${cfg.method}-${txSeq++}`,
          Status: 'SUCCESS',
          ConfirmedBy: usersByUsername.accountant.UserID,
          PaidAt: paidDate,
          CreatedAt: paidDate,
        },
      });
    } else if (cfg.status === 'PARTIAL') {
      const partialAmount = Math.round(total * cfg.payRatio);
      const partialPaidAt = addDays(now, -Math.min(Math.max(1, now.getDate() - 1), 6));
      await prisma.payment.create({
        data: {
          InvoiceID: inv.InvoiceID,
          CommissionID: null,
          Amount: partialAmount,
          Method: cfg.method,
          TransactionCode: `TX-${cfg.method}-${txSeq++}`,
          Status: 'SUCCESS',
          ConfirmedBy: usersByUsername.accountant.UserID,
          PaidAt: partialPaidAt,
          CreatedAt: partialPaidAt,
        },
      });
    }
  }

  // =========================================================================
  // 12. HISTORICAL PAYROLL & COMMISSION (Thang truoc de demo bao cao)
  // =========================================================================
  const appliedRate = 350000 * 1.1; // Teacher 1 hourly rate * IELTS-FND RateFactor
  const prevPayroll = await prisma.payroll.create({
    data: {
      TeacherID: teacher1.TeacherID,
      PeriodMonth: prevMonthStr,
      TotalHours: 2.0,
      BaseAmount: appliedRate * 2.0,
      AdjustmentAmount: 0,
      AdjustmentReason: null,
      TotalAmount: appliedRate * 2.0,
      Status: 'PAID',
      ApprovedBy: usersByUsername.director.UserID,
      ApprovedAt: addDays(now, -18),
      PaidAt: addDays(now, -15),
    },
  });

  await prisma.payrollDetail.create({
    data: {
      PayrollID: prevPayroll.PayrollID,
      ScheduleID: prevMonthSession.ScheduleID,
      TeachingHours: 2.0,
      AppliedHourlyRate: appliedRate,
      Amount: appliedRate * 2.0,
      Note: 'Buổi giảng lớp IELTS-FND-K2601 (kỳ trước)',
    },
  });

  await prisma.commission.create({
    data: {
      SalesID: usersByUsername.sales.UserID,
      PeriodMonth: prevMonthStr,
      QualifiedRevenue: 20000000,
      CommissionRate: 8.0,
      BaseCommission: 1600000,
      AdjustmentAmount: 200000,
      AdjustmentReason: 'Thưởng vượt chỉ tiêu tuyển sinh tháng trước',
      TotalAmount: 1800000,
      Status: 'PAID',
      ApprovedBy: usersByUsername.director.UserID,
      ApprovedAt: addDays(now, -17),
      PaidAt: addDays(now, -14),
    },
  });

  // =========================================================================
  // 13. AUXILIARY TABLES (6 bang phu tro)
  // =========================================================================
  await prisma.systemSetting.createMany({
    data: [
      { SettingKey: 'CENTER_NAME', SettingValue: 'Apex English Center', DataType: 'STRING', Category: 'GENERAL', Description: 'Tên thương hiệu trung tâm tiếng Anh', UpdatedBy: usersByUsername.admin.UserID },
      { SettingKey: 'DEFAULT_COMMISSION_RATE', SettingValue: '8', DataType: 'NUMBER', Category: 'FINANCE', Description: 'Tỷ lệ hoa hồng tuyển sinh mặc định (%)', UpdatedBy: usersByUsername.admin.UserID },
      { SettingKey: 'MIN_TUITION_RATIO_FOR_ENROLL', SettingValue: '0.5', DataType: 'NUMBER', Category: 'ACADEMIC', Description: 'Tỷ lệ đóng học phí tối thiểu để chuyển lớp ACTIVE (50%)', UpdatedBy: usersByUsername.admin.UserID },
      { SettingKey: 'LATE_THRESHOLD_MINUTES', SettingValue: '15', DataType: 'NUMBER', Category: 'ACADEMIC', Description: 'Số phút đi trễ tối đa trước khi tính ABSENT', UpdatedBy: usersByUsername.admin.UserID },
      { SettingKey: 'CURRENCY', SettingValue: 'VND', DataType: 'STRING', Category: 'FINANCE', Description: 'Đơn vị tiền tệ hiển thị trên hóa đơn', UpdatedBy: usersByUsername.admin.UserID },
      { SettingKey: 'VIETQR_CONFIG', SettingValue: JSON.stringify({ bankCode: 'VCB', accountNo: '0123456789', accountName: 'APEX ENGLISH CENTER' }), DataType: 'JSON', Category: 'PAYMENT', Description: 'Cấu hình tài khoản nhận thanh toán VietQR giả lập', UpdatedBy: usersByUsername.admin.UserID },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      { UserID: usersByUsername.admin.UserID, Action: 'SYSTEM_INIT', EntityName: 'System_Settings', EntityID: null, OldValues: null, NewValues: { centerName: 'Apex English Center' }, IpAddress: '127.0.0.1', UserAgent: 'Seeder/1.0' },
      { UserID: usersByUsername.sales.UserID, Action: 'LEAD_CONVERTED', EntityName: 'Leads', EntityID: leads[7].LeadID, OldValues: { Status: 'QUALIFIED' }, NewValues: { Status: 'CONVERTED' }, IpAddress: '127.0.0.1', UserAgent: 'Seeder/1.0' },
      { UserID: usersByUsername.academic.UserID, Action: 'CLASS_OPENED', EntityName: 'Classes', EntityID: class1.ClassID, OldValues: { Status: 'PLANNED' }, NewValues: { Status: 'OPEN' }, IpAddress: '127.0.0.1', UserAgent: 'Seeder/1.0' },
      { UserID: usersByUsername.accountant.UserID, Action: 'PAYMENT_CONFIRMED', EntityName: 'Invoices', EntityID: invoicesByIdx[0].InvoiceID, OldValues: { Status: 'UNPAID' }, NewValues: { Status: 'PAID' }, IpAddress: '127.0.0.1', UserAgent: 'Seeder/1.0' },
      { UserID: usersByUsername.director.UserID, Action: 'PAYROLL_APPROVED', EntityName: 'Payroll', EntityID: prevPayroll.PayrollID, OldValues: { Status: 'PENDING' }, NewValues: { Status: 'PAID' }, IpAddress: '127.0.0.1', UserAgent: 'Seeder/1.0' },
    ],
  });

  await prisma.studentRequest.createMany({
    data: [
      {
        StudentID: students[0].StudentID,
        SubmittedBy: usersByUsername.parent.UserID,
        EnrollmentID: enrollments[0].EnrollmentID,
        RequestType: 'PAUSE',
        TargetClassID: null,
        Reason: 'Gia đình có việc cá nhân, xin bảo lưu 2 tuần sau kỳ thi giữa kỳ.',
        EffectiveDate: dateOnly(addDays(now, 7)),
        Status: 'PENDING',
      },
      {
        StudentID: students[3].StudentID,
        SubmittedBy: usersByUsername.student4.UserID,
        EnrollmentID: enrollments[8].EnrollmentID,
        RequestType: 'TRANSFER',
        TargetClassID: class4.ClassID,
        Reason: 'Trùng lịch học đại học buổi tối thứ 2-4-6, xin chuyển sang lớp giao tiếp tối 3-5.',
        EffectiveDate: dateOnly(addDays(now, 5)),
        Status: 'PENDING',
      },
    ],
  });

  await prisma.teacherLeaveRequest.create({
    data: {
      TeacherID: teacher2.TeacherID,
      ScheduleID: currentWeekSchedules[8].ScheduleID, // Class 3 Fri session
      RequestType: 'MAKEUP',
      ProposedStartAt: atTime(addDays(currentMonday, 6), 14, 0),
      ProposedEndAt: atTime(addDays(currentMonday, 6), 15, 30),
      SubstituteTeacherID: null,
      Reason: 'Bận lịch coi thi chứng chỉ vào tối thứ 6, xin dời dạy bù sang chiều Chủ nhật.',
      Status: 'PENDING',
    },
  });

  await prisma.refundRequest.create({
    data: {
      InvoiceID: invoicesByIdx[13].InvoiceID,
      StudentID: students[13].StudentID,
      EnrollmentID: enrollments[7].EnrollmentID,
      TotalSessions: 30,
      CompletedSessions: 6,
      RemainingSessions: 24,
      RequestedAmount: 2500000,
      ApprovedAmount: null,
      Reason: 'Học viên tạm dừng dài hạn do chuyển nơi công tác.',
      Status: 'PENDING',
      RequestedBy: usersByUsername.accountant.UserID,
    },
  });

  await prisma.notification.createMany({
    data: [
      { UserID: usersByUsername.academic.UserID, Channel: 'IN_APP', Title: 'Yêu cầu bảo lưu mới', Message: 'Phụ huynh Nguyễn Văn Hùng vừa gửi đơn xin bảo lưu cho học viên Nguyễn Gia Huy.', RelatedEntity: 'Student_Requests', RelatedID: 1, Status: 'SENT', IsRead: false },
      { UserID: usersByUsername.academic.UserID, Channel: 'IN_APP', Title: 'Đề xuất dạy bù từ Giáo viên', Message: 'GV Bùi Thanh Tùng xin dạy bù buổi tối thứ 6 lớp TOEIC-650-K2601.', RelatedEntity: 'Teacher_Leave_Requests', RelatedID: 1, Status: 'SENT', IsRead: false },
      { UserID: usersByUsername.student.UserID, Channel: 'ZALO_ZNS', Title: 'Nhắc lịch học tuần này', Message: 'Bạn có 3 buổi học lớp IELTS-FND-K2601 vào Thứ 2, 4, 6 lúc 18:00 tại Phòng A101.', RelatedEntity: 'Classes', RelatedID: class1.ClassID, Status: 'SENT', IsRead: true, ReadAt: addDays(now, -1) },
      { UserID: usersByUsername.parent.UserID, Channel: 'EMAIL', Title: 'Xác nhận hoàn tất học phí', Message: 'Học phí khóa IELTS Foundation của học viên Nguyễn Gia Huy đã được xác nhận thanh toán.', RelatedEntity: 'Invoices', RelatedID: invoicesByIdx[0].InvoiceID, Status: 'SENT', IsRead: true, ReadAt: addDays(now, -2) },
      { UserID: usersByUsername.director.UserID, Channel: 'IN_APP', Title: 'Hóa đơn quá hạn cần lưu ý', Message: 'Hiện có 2 hóa đơn chưa thanh toán đã quá hạn và 1 hóa đơn đóng một phần quá hạn.', RelatedEntity: 'Invoices', RelatedID: null, Status: 'SENT', IsRead: false },
    ],
  });

  // Summary log
  console.log('✅ Seed du lieu thanh cong!');
  console.log('-------------------------------------------');
  console.log('👥 Users (8 vai tro chinh, mat khau chung: 123456):');
  console.log('   admin | director | sales | academic | teacher | accountant | student | parent');
  console.log(`📚 Courses: ${coursesData.length}`);
  console.log('🏫 Rooms: 4');
  console.log(`🎯 Leads: ${leads.length}`);
  console.log(`🎓 Students: ${students.length}`);
  console.log('📖 Classes: 4');
  console.log(`📅 Schedules (current week): ${currentWeekSchedules.length} (+${pastSchedules.length + 1} lich su)`);
  console.log(`🧾 Invoices: ${invoiceConfigs.length} (8 PAID, 4 PARTIAL, 3 UNPAID)`);
  console.log('-------------------------------------------');
}

main()
  .catch((err) => {
    console.error('❌ Seed that bai:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
