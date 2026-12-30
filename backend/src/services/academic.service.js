const AppError = require('../utils/appError');
const academicRepo = require('../repositories/academic.repository');
const auditService = require('./audit.service');

function fmtTime(dt) {
  return new Date(dt).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function evaluateStudentTuition(invoices = [], minRatio = 0.5) {
  if (!invoices || invoices.length === 0) {
    return {
      eligible: false,
      paidAmount: 0,
      totalAmount: 0,
      paidRatio: 0,
      invoiceStatus: 'NONE',
      linkableInvoiceId: null,
    };
  }

  // Pick best invoice (prefer PAID, then highest paid ratio)
  let best = null;
  for (const inv of invoices) {
    const total = Number(inv.TotalAmount || 0);
    const paid = (inv.Payments || []).reduce((s, p) => s + Number(p.Amount || 0), 0);
    const ratio = total > 0 ? paid / total : 0;
    const eligible = inv.Status === 'PAID' || (total > 0 && ratio >= minRatio);
    const candidate = {
      eligible,
      paidAmount: paid,
      totalAmount: total,
      paidRatio: Math.round(ratio * 1000) / 10,
      invoiceStatus: inv.Status,
      linkableInvoiceId: inv.EnrollmentID ? null : inv.InvoiceID,
      invoiceId: inv.InvoiceID,
    };
    if (!best || (candidate.eligible && !best.eligible) || candidate.paidRatio > best.paidRatio) {
      best = candidate;
    }
  }
  return best;
}

// ===== UC 4.2.10: Courses & Rooms =====
async function listCourses() {
  const rows = await academicRepo.findCourses();
  return rows.map((c) => ({
    ...c,
    TuitionFee: Number(c.TuitionFee),
    DurationHours: Number(c.DurationHours),
    RateFactor: Number(c.RateFactor),
  }));
}

async function createCourse(payload, actor, req) {
  const created = await academicRepo.createCourse({
    CourseCode: payload.CourseCode.trim().toUpperCase(),
    CourseName: payload.CourseName.trim(),
    Description: payload.Description || null,
    TuitionFee: payload.TuitionFee,
    TotalSessions: payload.TotalSessions,
    DurationHours: payload.DurationHours,
    RateFactor: payload.RateFactor ?? 1.0,
    Status: payload.Status || 'ACTIVE',
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_COURSE',
    entityName: 'Courses',
    entityId: created.CourseID,
    newValues: created,
    req,
  });

  return {
    ...created,
    TuitionFee: Number(created.TuitionFee),
    DurationHours: Number(created.DurationHours),
    RateFactor: Number(created.RateFactor),
  };
}

async function updateCourse(courseId, payload, actor, req) {
  const existing = await academicRepo.findCourseById(courseId);
  if (!existing) throw new AppError(404, 'Không tìm thấy khóa học');

  const data = {};
  if (payload.CourseName !== undefined) data.CourseName = payload.CourseName.trim();
  if (payload.Description !== undefined) data.Description = payload.Description || null;
  if (payload.TuitionFee !== undefined) data.TuitionFee = payload.TuitionFee;
  if (payload.TotalSessions !== undefined) data.TotalSessions = payload.TotalSessions;
  if (payload.DurationHours !== undefined) data.DurationHours = payload.DurationHours;
  if (payload.RateFactor !== undefined) data.RateFactor = payload.RateFactor;
  if (payload.Status !== undefined) data.Status = payload.Status;

  const updated = await academicRepo.updateCourse(courseId, data);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_COURSE',
    entityName: 'Courses',
    entityId: updated.CourseID,
    oldValues: existing,
    newValues: updated,
    req,
  });

  return {
    ...updated,
    TuitionFee: Number(updated.TuitionFee),
    DurationHours: Number(updated.DurationHours),
    RateFactor: Number(updated.RateFactor),
  };
}

async function listRooms() {
  return academicRepo.findRooms();
}

async function createRoom(payload, actor, req) {
  const created = await academicRepo.createRoom({
    RoomName: payload.RoomName.trim(),
    Location: payload.Location.trim(),
    RoomType: payload.RoomType,
    Capacity: payload.Capacity,
    Status: payload.Status || 'AVAILABLE',
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_ROOM',
    entityName: 'Rooms',
    entityId: created.RoomID,
    newValues: created,
    req,
  });

  return created;
}

async function updateRoom(roomId, payload, actor, req) {
  const existing = await academicRepo.findRoomById(roomId);
  if (!existing) throw new AppError(404, 'Không tìm thấy phòng học');

  const data = {};
  if (payload.RoomName !== undefined) data.RoomName = payload.RoomName.trim();
  if (payload.Location !== undefined) data.Location = payload.Location.trim();
  if (payload.RoomType !== undefined) data.RoomType = payload.RoomType;
  if (payload.Capacity !== undefined) data.Capacity = payload.Capacity;
  if (payload.Status !== undefined) data.Status = payload.Status;

  const updated = await academicRepo.updateRoom(roomId, data);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_ROOM',
    entityName: 'Rooms',
    entityId: updated.RoomID,
    oldValues: existing,
    newValues: updated,
    req,
  });

  return updated;
}

async function listTeachers() {
  const rows = await academicRepo.findActiveTeachers();
  return rows.map((t) => ({
    ...t,
    HourlyRate: Number(t.HourlyRate),
  }));
}

// ===== UC 4.2.11: Classes & Schedule Conflict Detection (Hard Rule #2) =====
async function listClasses({ status } = {}) {
  const rows = await academicRepo.findClasses({ status });
  return rows.map((cls) => {
    const activeStudents = cls.Enrollments.filter((e) => e.Status === 'ACTIVE').length;
    const pendingStudents = cls.Enrollments.filter((e) => e.Status === 'PENDING').length;
    const totalSessionsScheduled = cls.Schedules.length;
    const doneSessions = cls.Schedules.filter((s) => s.Status === 'DONE').length;
    return {
      ClassID: cls.ClassID,
      CourseID: cls.CourseID,
      TeacherID: cls.TeacherID,
      ClassCode: cls.ClassCode,
      StartDate: cls.StartDate,
      EndDate: cls.EndDate,
      MaxStudents: cls.MaxStudents,
      Status: cls.Status,
      Course: {
        ...cls.Course,
        TuitionFee: Number(cls.Course.TuitionFee),
        DurationHours: Number(cls.Course.DurationHours),
      },
      Teacher: cls.Teacher
        ? { ...cls.Teacher, HourlyRate: Number(cls.Teacher.HourlyRate) }
        : null,
      activeStudents,
      pendingStudents,
      totalSessionsScheduled,
      doneSessions,
    };
  });
}

async function createClass(payload, actor, req) {
  const startDate = new Date(`${payload.StartDate}T00:00:00.000Z`);
  const endDate = new Date(`${payload.EndDate}T00:00:00.000Z`);
  if (endDate < startDate) {
    throw new AppError(400, 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu');
  }

  const course = await academicRepo.findCourseById(payload.CourseID);
  if (!course) throw new AppError(404, 'Không tìm thấy khóa học');

  const created = await academicRepo.createClass({
    CourseID: BigInt(payload.CourseID),
    TeacherID: payload.TeacherID ? BigInt(payload.TeacherID) : null,
    ClassCode: payload.ClassCode.trim().toUpperCase(),
    StartDate: startDate,
    EndDate: endDate,
    MaxStudents: payload.MaxStudents,
    Status: payload.Status || 'OPEN',
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_CLASS',
    entityName: 'Classes',
    entityId: created.ClassID,
    newValues: {
      ClassCode: created.ClassCode,
      CourseID: created.CourseID,
      TeacherID: created.TeacherID,
      MaxStudents: created.MaxStudents,
      Status: created.Status,
    },
    req,
  });

  return created;
}

async function updateClass(classId, payload, actor, req) {
  const existing = await academicRepo.findClassById(classId);
  if (!existing) throw new AppError(404, 'Không tìm thấy lớp học');

  const nextStart = payload.StartDate ? new Date(`${payload.StartDate}T00:00:00.000Z`) : existing.StartDate;
  const nextEnd = payload.EndDate ? new Date(`${payload.EndDate}T00:00:00.000Z`) : existing.EndDate;
  if (nextEnd < nextStart) {
    throw new AppError(400, 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu');
  }

  const data = {};
  if (payload.TeacherID !== undefined) data.TeacherID = payload.TeacherID ? BigInt(payload.TeacherID) : null;
  if (payload.StartDate !== undefined) data.StartDate = nextStart;
  if (payload.EndDate !== undefined) data.EndDate = nextEnd;
  if (payload.MaxStudents !== undefined) data.MaxStudents = payload.MaxStudents;
  if (payload.Status !== undefined) data.Status = payload.Status;

  const updated = await academicRepo.updateClass(classId, data);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_CLASS',
    entityName: 'Classes',
    entityId: updated.ClassID,
    oldValues: {
      TeacherID: existing.TeacherID,
      MaxStudents: existing.MaxStudents,
      Status: existing.Status,
    },
    newValues: data,
    req,
  });

  return updated;
}

async function checkScheduleConflict({ RoomID, TeacherID, StartAt, EndAt, excludeScheduleId }) {
  const startAt = new Date(StartAt);
  const endAt = new Date(EndAt);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new AppError(400, 'Thời gian StartAt / EndAt không hợp lệ');
  }
  if (endAt <= startAt) {
    throw new AppError(400, 'Giờ kết thúc (EndAt) phải lớn hơn giờ bắt đầu (StartAt)');
  }

  const rawConflicts = await academicRepo.findConflictingSchedules({
    roomId: RoomID || null,
    teacherId: TeacherID || null,
    startAt,
    endAt,
    excludeScheduleId: excludeScheduleId || null,
  });

  const conflicts = rawConflicts.map((s) => {
    const reasons = [];
    if (RoomID && s.RoomID !== null && BigInt(s.RoomID) === BigInt(RoomID)) {
      reasons.push('ROOM');
    }
    if (TeacherID && BigInt(s.TeacherID) === BigInt(TeacherID)) {
      reasons.push('TEACHER');
    }
    const reasonText = reasons
      .map((r) =>
        r === 'ROOM'
          ? `trùng phòng ${s.Room?.RoomName || ''}`
          : `trùng giáo viên ${s.Teacher?.User?.FullName || ''}`
      )
      .join(' & ');

    return {
      scheduleId: s.ScheduleID,
      classCode: s.Class.ClassCode,
      courseName: s.Class.Course?.CourseName,
      roomName: s.Room?.RoomName || null,
      teacherName: s.Teacher?.User?.FullName || null,
      startAt: s.StartAt,
      endAt: s.EndAt,
      reasons,
      message: `Xung đột ${reasonText} với lớp ${s.Class.ClassCode} (${fmtTime(s.StartAt)} - ${fmtTime(s.EndAt)})`,
    };
  });

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

async function listSchedules({ classId, teacherId, roomId, from, to }) {
  const where = {};
  if (classId && /^\d+$/.test(String(classId))) where.ClassID = BigInt(classId);
  if (teacherId && /^\d+$/.test(String(teacherId))) where.TeacherID = BigInt(teacherId);
  if (roomId && /^\d+$/.test(String(roomId))) where.RoomID = BigInt(roomId);
  if (from || to) {
    where.StartAt = {};
    if (from) where.StartAt.gte = new Date(from);
    if (to) where.StartAt.lte = new Date(to);
  }
  const items = await academicRepo.findSchedules({ where });
  return items.map((s) => ({
    ...s,
    billedInPayroll: Boolean(s.PayrollDetail),
  }));
}

async function createSchedule(payload, actor, req) {
  const cls = await academicRepo.findClassById(payload.ClassID);
  if (!cls) throw new AppError(404, 'Không tìm thấy lớp học');

  if (payload.RoomID) {
    const room = await academicRepo.findRoomById(payload.RoomID);
    if (!room) throw new AppError(404, 'Không tìm thấy phòng học');
    if (room.Status === 'MAINTENANCE') {
      throw new AppError(400, `Phòng ${room.RoomName} đang bảo trì (MAINTENANCE), không thể xếp lịch`);
    }
    const activeCount = cls.Enrollments.length;
    if (room.Capacity < activeCount) {
      throw new AppError(
        400,
        `Sức chứa phòng ${room.RoomName} (${room.Capacity}) nhỏ hơn sĩ số hiện tại của lớp (${activeCount})`
      );
    }
  }

  const conflictCheck = await checkScheduleConflict({
    RoomID: payload.RoomID || null,
    TeacherID: payload.TeacherID,
    StartAt: payload.StartAt,
    EndAt: payload.EndAt,
  });

  if (conflictCheck.hasConflict) {
    throw new AppError(
      409,
      conflictCheck.conflicts.map((c) => c.message).join(' | '),
      { conflicts: conflictCheck.conflicts }
    );
  }

  const created = await academicRepo.createSchedule({
    ClassID: BigInt(payload.ClassID),
    RoomID: payload.RoomID ? BigInt(payload.RoomID) : null,
    TeacherID: BigInt(payload.TeacherID),
    StartAt: new Date(payload.StartAt),
    EndAt: new Date(payload.EndAt),
    SessionType: payload.SessionType || 'REGULAR',
    Status: 'SCHEDULED',
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_SCHEDULE',
    entityName: 'Schedules',
    entityId: created.ScheduleID,
    newValues: {
      ClassID: created.ClassID,
      RoomID: created.RoomID,
      TeacherID: created.TeacherID,
      StartAt: created.StartAt,
      EndAt: created.EndAt,
      SessionType: created.SessionType,
    },
    req,
  });

  return created;
}

async function updateSchedule(scheduleId, payload, actor, req) {
  const existing = await academicRepo.findScheduleById(scheduleId);
  if (!existing) throw new AppError(404, 'Không tìm thấy buổi học');

  if (existing.PayrollDetail) {
    throw new AppError(400, 'Buổi học đã được chốt bảng lương (Payroll_Details), không thể chỉnh sửa');
  }

  const nextRoomId = payload.RoomID !== undefined ? payload.RoomID : existing.RoomID;
  const nextTeacherId = payload.TeacherID !== undefined ? payload.TeacherID : existing.TeacherID;
  const nextStartAt = payload.StartAt ? new Date(payload.StartAt) : existing.StartAt;
  const nextEndAt = payload.EndAt ? new Date(payload.EndAt) : existing.EndAt;
  const nextStatus = payload.Status || existing.Status;

  if (nextStatus !== 'CANCELLED') {
    const conflictCheck = await checkScheduleConflict({
      RoomID: nextRoomId,
      TeacherID: nextTeacherId,
      StartAt: nextStartAt,
      EndAt: nextEndAt,
      excludeScheduleId: scheduleId,
    });
    if (conflictCheck.hasConflict) {
      throw new AppError(
        409,
        conflictCheck.conflicts.map((c) => c.message).join(' | '),
        { conflicts: conflictCheck.conflicts }
      );
    }
  }

  const updated = await academicRepo.updateSchedule(scheduleId, {
    RoomID: nextRoomId ? BigInt(nextRoomId) : null,
    TeacherID: BigInt(nextTeacherId),
    StartAt: nextStartAt,
    EndAt: nextEndAt,
    SessionType: payload.SessionType || existing.SessionType,
    Status: nextStatus,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_SCHEDULE',
    entityName: 'Schedules',
    entityId: updated.ScheduleID,
    oldValues: {
      RoomID: existing.RoomID,
      TeacherID: existing.TeacherID,
      StartAt: existing.StartAt,
      EndAt: existing.EndAt,
      Status: existing.Status,
    },
    newValues: {
      RoomID: updated.RoomID,
      TeacherID: updated.TeacherID,
      StartAt: updated.StartAt,
      EndAt: updated.EndAt,
      Status: updated.Status,
    },
    req,
  });

  return updated;
}

// ===== UC 4.2.12: Student Allocation & Hard Rule #3 =====
async function getClassRoster(classId) {
  const [data, minRatio] = await Promise.all([
    academicRepo.findClassRosterData(classId),
    academicRepo.getMinTuitionRatio(),
  ]);
  if (!data) throw new AppError(404, 'Không tìm thấy lớp học');

  const { cls, candidateStudents } = data;
  const roomCapacities = cls.Schedules.filter((s) => s.Room).map((s) => s.Room.Capacity);
  const minRoomCapacity = roomCapacities.length > 0 ? Math.min(...roomCapacities) : null;

  const roster = cls.Enrollments.map((enr) => {
    const courseInvoices = enr.Student.Invoices.filter((i) => i.CourseID === cls.CourseID);
    const tuition = evaluateStudentTuition(courseInvoices, minRatio);
    return {
      EnrollmentID: enr.EnrollmentID,
      StudentID: enr.StudentID,
      FullName: enr.Student.FullName,
      Phone: enr.Student.Phone,
      Status: enr.Status,
      EnrolledAt: enr.EnrolledAt,
      LeftAt: enr.LeftAt,
      tuition,
    };
  });

  const activeStudentsCount = roster.filter((r) => r.Status === 'ACTIVE').length;
  const effectiveMaxCapacity =
    minRoomCapacity !== null ? Math.min(cls.MaxStudents, minRoomCapacity) : cls.MaxStudents;

  const candidates = candidateStudents
    .filter((st) => st.Enrollments.length === 0)
    .map((st) => ({
      StudentID: st.StudentID,
      FullName: st.FullName,
      Phone: st.Phone,
      tuition: evaluateStudentTuition(st.Invoices, minRatio),
    }))
    .sort((a, b) => Number(b.tuition.eligible) - Number(a.tuition.eligible));

  return {
    classInfo: {
      ClassID: cls.ClassID,
      ClassCode: cls.ClassCode,
      CourseName: cls.Course.CourseName,
      MaxStudents: cls.MaxStudents,
      minRoomCapacity,
      effectiveMaxCapacity,
      activeStudentsCount,
      minTuitionRatioPercent: Math.round(minRatio * 100),
    },
    roster,
    candidates,
  };
}

async function enrollStudent(classId, { StudentID, Status = 'ACTIVE' }, actor, req) {
  const cls = await academicRepo.findClassById(classId);
  if (!cls) throw new AppError(404, 'Không tìm thấy lớp học');

  const existingEnr = await academicRepo.findExistingEnrollment(StudentID, classId);
  if (existingEnr) {
    throw new AppError(409, 'Học viên này đã có ghi danh trong lớp học');
  }

  const student = await academicRepo.findStudentWithCourseInvoices(StudentID, cls.CourseID);
  if (!student) throw new AppError(404, 'Không tìm thấy học viên');

  const minRatio = await academicRepo.getMinTuitionRatio();
  const tuition = evaluateStudentTuition(student.Invoices, minRatio);

  if (Status === 'ACTIVE') {
    const activeCount = cls.Enrollments.length;
    if (activeCount + 1 > cls.MaxStudents) {
      throw new AppError(
        400,
        `Lớp ${cls.ClassCode} đã đạt sĩ số tối đa (${activeCount}/${cls.MaxStudents})`
      );
    }
    const roomCaps = cls.Schedules.filter((s) => s.Room).map((s) => s.Room.Capacity);
    const minRoomCap = roomCaps.length > 0 ? Math.min(...roomCaps) : null;
    if (minRoomCap !== null && activeCount + 1 > minRoomCap) {
      throw new AppError(
        400,
        `Vượt sức chứa phòng học của lớp (${activeCount + 1}/${minRoomCap})`
      );
    }
    if (!tuition.eligible) {
      throw new AppError(
        400,
        `Học viên chưa đủ điều kiện học phí để xếp lớp ACTIVE (đã đóng ${tuition.paidRatio}%, yêu cầu tối thiểu ${Math.round(
          minRatio * 100
        )}%)`
      );
    }
  }

  const enrollment = await academicRepo.createEnrollmentTx({
    studentId: StudentID,
    classId,
    status: Status,
    linkInvoiceId: tuition.linkableInvoiceId,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'ENROLL_STUDENT',
    entityName: 'Enrollments',
    entityId: enrollment.EnrollmentID,
    newValues: {
      StudentID: enrollment.StudentID,
      ClassID: enrollment.ClassID,
      Status: enrollment.Status,
    },
    req,
  });

  return enrollment;
}

async function updateEnrollmentStatus(enrollmentId, { Status }, actor, req) {
  const existing = await academicRepo.findEnrollmentById(enrollmentId);
  if (!existing) throw new AppError(404, 'Không tìm thấy lượt ghi danh');

  if (Status === 'ACTIVE' && existing.Status !== 'ACTIVE') {
    const activeCount = existing.Class.Enrollments.length;
    if (activeCount + 1 > existing.Class.MaxStudents) {
      throw new AppError(
        400,
        `Lớp ${existing.Class.ClassCode} đã đủ sĩ số tối đa (${activeCount}/${existing.Class.MaxStudents})`
      );
    }
    const student = await academicRepo.findStudentWithCourseInvoices(
      existing.StudentID,
      existing.Class.CourseID
    );
    const minRatio = await academicRepo.getMinTuitionRatio();
    const tuition = evaluateStudentTuition(student?.Invoices || [], minRatio);
    if (!tuition.eligible) {
      throw new AppError(
        400,
        `Học viên chưa đủ điều kiện học phí để kích hoạt ACTIVE (đã đóng ${tuition.paidRatio}%, yêu cầu ${Math.round(
          minRatio * 100
        )}%)`
      );
    }
  }

  const leftAt = ['PAUSED', 'TRANSFERRED', 'CANCELLED', 'COMPLETED'].includes(Status)
    ? new Date()
    : null;
  const updated = await academicRepo.updateEnrollmentStatus(enrollmentId, Status, leftAt);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_ENROLLMENT_STATUS',
    entityName: 'Enrollments',
    entityId: updated.EnrollmentID,
    oldValues: { Status: existing.Status },
    newValues: { Status: updated.Status },
    req,
  });

  return updated;
}

// ===== UC 4.2.13: Approvals =====
async function listAllRequests({ status } = {}) {
  const [studentRequests, teacherLeaveRequests] = await Promise.all([
    academicRepo.findStudentRequests({ status }),
    academicRepo.findTeacherLeaveRequests({ status }),
  ]);
  return { studentRequests, teacherLeaveRequests };
}

async function reviewStudentRequest(requestId, { Decision, ReviewNote }, actor, req) {
  const request = await academicRepo.findStudentRequestById(requestId);
  if (!request) throw new AppError(404, 'Không tìm thấy đơn yêu cầu học viên');
  if (request.Status !== 'PENDING') {
    throw new AppError(400, `Đơn này đã được xử lý (${request.Status})`);
  }

  let pauseEnrollmentId = null;
  let pauseStudentId = null;
  let transferAction = null;

  if (Decision === 'APPROVED') {
    if (request.RequestType === 'PAUSE' && request.EnrollmentID) {
      pauseEnrollmentId = request.EnrollmentID;
      pauseStudentId = request.StudentID;
    } else if (request.RequestType === 'TRANSFER') {
      if (!request.EnrollmentID || !request.TargetClassID || !request.TargetClass) {
        throw new AppError(400, 'Đơn chuyển lớp thiếu thông tin lớp hiện tại hoặc lớp đích');
      }
      const targetActive = request.TargetClass.Enrollments.length;
      if (targetActive + 1 > request.TargetClass.MaxStudents) {
        throw new AppError(
          400,
          `Lớp đích ${request.TargetClass.ClassCode} đã đủ sĩ số (${targetActive}/${request.TargetClass.MaxStudents})`
        );
      }
      transferAction = {
        fromEnrollmentId: request.EnrollmentID,
        studentId: request.StudentID,
        targetClassId: request.TargetClassID,
      };
    }
  }

  const decisionText = Decision === 'APPROVED' ? 'được chấp thuận' : 'bị từ chối';
  const updated = await academicRepo.reviewStudentRequestTx({
    requestId,
    decision: Decision,
    reviewNote: ReviewNote,
    reviewerId: actor.UserID,
    pauseEnrollmentId,
    pauseStudentId,
    transferAction,
    notifyUserId: request.SubmittedBy,
    notifyTitle: `Kết quả đơn ${request.RequestType} — ${request.Student.FullName}`,
    notifyMessage: `Đơn ${request.RequestType} của học viên ${request.Student.FullName} đã ${decisionText}.${
      ReviewNote ? ` Ghi chú Giáo vụ: ${ReviewNote}` : ''
    }`,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'REVIEW_STUDENT_REQUEST',
    entityName: 'Student_Requests',
    entityId: updated.RequestID,
    oldValues: { Status: request.Status },
    newValues: { Status: Decision, ReviewNote, RequestType: request.RequestType },
    req,
  });

  return updated;
}

async function reviewTeacherLeaveRequest(
  leaveRequestId,
  { Decision, ReviewNote, SubstituteTeacherID, RoomID },
  actor,
  req
) {
  const request = await academicRepo.findTeacherLeaveRequestById(leaveRequestId);
  if (!request) throw new AppError(404, 'Không tìm thấy đơn báo bận/dạy bù');
  if (request.Status !== 'PENDING') {
    throw new AppError(400, `Đơn này đã được xử lý (${request.Status})`);
  }

  let scheduleAction = null;
  if (Decision === 'APPROVED') {
    if (request.RequestType === 'LEAVE') {
      scheduleAction = { type: 'LEAVE', scheduleId: request.ScheduleID };
    } else if (request.RequestType === 'SUBSTITUTE') {
      const subId = SubstituteTeacherID || request.SubstituteTeacherID;
      if (!subId) {
        throw new AppError(400, 'Vui lòng chỉ định giáo viên dạy thay (SubstituteTeacherID)');
      }
      const conflict = await checkScheduleConflict({
        RoomID: null,
        TeacherID: subId,
        StartAt: request.Schedule.StartAt,
        EndAt: request.Schedule.EndAt,
        excludeScheduleId: request.ScheduleID,
      });
      if (conflict.hasConflict) {
        throw new AppError(
          409,
          `Giáo viên dạy thay bị trùng lịch: ${conflict.conflicts.map((c) => c.message).join(' | ')}`,
          { conflicts: conflict.conflicts }
        );
      }
      scheduleAction = {
        type: 'SUBSTITUTE',
        scheduleId: request.ScheduleID,
        substituteTeacherId: subId,
      };
    } else if (request.RequestType === 'MAKEUP') {
      if (!request.ProposedStartAt || !request.ProposedEndAt) {
        throw new AppError(400, 'Đơn dạy bù thiếu thời gian đề xuất (ProposedStartAt / ProposedEndAt)');
      }
      const targetRoomId = RoomID || request.Schedule.RoomID;
      const conflict = await checkScheduleConflict({
        RoomID: targetRoomId,
        TeacherID: request.TeacherID,
        StartAt: request.ProposedStartAt,
        EndAt: request.ProposedEndAt,
        excludeScheduleId: request.ScheduleID,
      });
      if (conflict.hasConflict) {
        throw new AppError(
          409,
          `Lịch dạy bù đề xuất bị xung đột: ${conflict.conflicts.map((c) => c.message).join(' | ')}`,
          { conflicts: conflict.conflicts }
        );
      }
      scheduleAction = {
        type: 'MAKEUP',
        scheduleId: request.ScheduleID,
        classId: request.Schedule.ClassID,
        roomId: targetRoomId,
        teacherId: request.TeacherID,
        proposedStartAt: request.ProposedStartAt,
        proposedEndAt: request.ProposedEndAt,
      };
    }
  }

  const decisionText = Decision === 'APPROVED' ? 'được duyệt' : 'bị từ chối';
  const result = await academicRepo.reviewTeacherLeaveRequestTx({
    leaveRequestId,
    decision: Decision,
    reviewNote: ReviewNote,
    reviewerId: actor.UserID,
    scheduleAction,
    notifyUserId: request.Teacher.UserID,
    notifyTitle: `Kết quả đơn ${request.RequestType} lớp ${request.Schedule.Class.ClassCode}`,
    notifyMessage: `Yêu cầu ${request.RequestType} của bạn cho buổi ${fmtTime(
      request.Schedule.StartAt
    )} đã ${decisionText}.${ReviewNote ? ` Ghi chú Giáo vụ: ${ReviewNote}` : ''}`,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'REVIEW_TEACHER_LEAVE_REQUEST',
    entityName: 'Teacher_Leave_Requests',
    entityId: leaveRequestId,
    oldValues: { Status: request.Status },
    newValues: {
      Status: Decision,
      ReviewNote,
      RequestType: request.RequestType,
      createdMakeupScheduleId: result.createdMakeupSchedule?.ScheduleID || null,
    },
    req,
  });

  return result;
}

module.exports = {
  listCourses,
  createCourse,
  updateCourse,
  listRooms,
  createRoom,
  updateRoom,
  listTeachers,
  listClasses,
  createClass,
  updateClass,
  checkScheduleConflict,
  listSchedules,
  createSchedule,
  updateSchedule,
  getClassRoster,
  enrollStudent,
  updateEnrollmentStatus,
  listAllRequests,
  reviewStudentRequest,
  reviewTeacherLeaveRequest,
};
