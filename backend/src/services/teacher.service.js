const AppError = require('../utils/appError');
const teacherRepo = require('../repositories/teacher.repository');
const auditService = require('./audit.service');

function requireTeacherId(actor) {
  const teacherId = actor.TeacherProfile?.TeacherID;
  if (!teacherId) {
    throw new AppError(403, 'Tài khoản này chưa được liên kết hồ sơ Giáo viên (Teachers)');
  }
  return teacherId;
}

function getMonday(base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

// ===== UC 4.2.14: Weekly Schedule =====
async function getWeeklySchedule({ weekStart } = {}, actor) {
  const teacherId = requireTeacherId(actor);
  const start = weekStart ? getMonday(new Date(`${weekStart}T00:00:00`)) : getMonday(new Date());
  const end = new Date(start.getTime());
  end.setDate(end.getDate() + 7);

  const schedules = await teacherRepo.findTeacherSchedules({
    teacherId,
    weekStart: start,
    weekEnd: end,
  });

  let totalHours = 0;
  let done = 0;
  let scheduled = 0;
  let cancelled = 0;

  const items = schedules.map((s) => {
    const durationHours = round1(
      (new Date(s.EndAt).getTime() - new Date(s.StartAt).getTime()) / (1000 * 60 * 60)
    );
    if (s.Status !== 'CANCELLED') totalHours += durationHours;
    if (s.Status === 'DONE') done += 1;
    else if (s.Status === 'SCHEDULED') scheduled += 1;
    else cancelled += 1;

    return {
      ScheduleID: s.ScheduleID,
      ClassID: s.ClassID,
      ClassCode: s.Class.ClassCode,
      CourseName: s.Class.Course.CourseName,
      CourseCode: s.Class.Course.CourseCode,
      Room: s.Room,
      StartAt: s.StartAt,
      EndAt: s.EndAt,
      durationHours,
      SessionType: s.SessionType,
      Status: s.Status,
      activeStudentsCount: s.Class.Enrollments.length,
      markedCount: s._count.Attendances,
      hasPendingLeaveRequest: s.LeaveRequests.length > 0,
    };
  });

  return {
    weekRange: {
      start: start.toISOString(),
      end: new Date(end.getTime() - 1).toISOString(),
    },
    summary: {
      total: items.length,
      scheduled,
      done,
      cancelled,
      totalHours: round1(totalHours),
    },
    items,
  };
}

// ===== UC 4.2.15: Attendance & Auto DONE =====
async function getSessionAttendance(scheduleId, actor) {
  const teacherId = requireTeacherId(actor);
  const data = await teacherRepo.findScheduleForAttendance(scheduleId);
  if (!data) throw new AppError(404, 'Không tìm thấy buổi học');

  const { schedule, doneSessionsCount, classAttendances } = data;
  if (BigInt(schedule.TeacherID) !== BigInt(teacherId)) {
    throw new AppError(403, 'Bạn chỉ có thể điểm danh buổi học do chính mình phụ trách');
  }

  const existingByStudent = {};
  for (const att of schedule.Attendances) {
    existingByStudent[att.StudentID.toString()] = att;
  }

  const statsByStudent = {};
  for (const att of classAttendances) {
    const key = att.StudentID.toString();
    if (!statsByStudent[key]) {
      statsByStudent[key] = { total: 0, present: 0, late: 0, excused: 0, absent: 0 };
    }
    statsByStudent[key].total += 1;
    if (att.Status === 'PRESENT') statsByStudent[key].present += 1;
    else if (att.Status === 'LATE') statsByStudent[key].late += 1;
    else if (att.Status === 'EXCUSED') statsByStudent[key].excused += 1;
    else if (att.Status === 'ABSENT') statsByStudent[key].absent += 1;
  }

  const totalSessions = schedule.Class.Course.TotalSessions;
  const remainingSessions = Math.max(0, totalSessions - doneSessionsCount);

  const students = schedule.Class.Enrollments.map((enr) => {
    const st = enr.Student;
    const key = st.StudentID.toString();
    const cur = existingByStudent[key];
    const stat = statsByStudent[key] || { total: 0, present: 0, late: 0, excused: 0, absent: 0 };
    const attendanceRate =
      stat.total > 0 ? round1(((stat.present + stat.late) / stat.total) * 100) : 100;

    return {
      StudentID: st.StudentID,
      FullName: st.FullName,
      Phone: st.Phone,
      GuardianPhone: st.GuardianPhone,
      currentStatus: cur?.Status || 'PRESENT',
      currentNote: cur?.Note || '',
      isMarked: Boolean(cur),
      stats: {
        ...stat,
        attendanceRate,
      },
    };
  });

  return {
    schedule: {
      ScheduleID: schedule.ScheduleID,
      ClassID: schedule.ClassID,
      ClassCode: schedule.Class.ClassCode,
      CourseName: schedule.Class.Course.CourseName,
      RoomName: schedule.Room?.RoomName || 'Online',
      StartAt: schedule.StartAt,
      EndAt: schedule.EndAt,
      Status: schedule.Status,
      totalSessions,
      doneSessionsCount,
      remainingSessions,
    },
    students,
  };
}

async function submitSessionAttendance(scheduleId, { items }, actor, req) {
  const teacherId = requireTeacherId(actor);
  const data = await teacherRepo.findScheduleForAttendance(scheduleId);
  if (!data) throw new AppError(404, 'Không tìm thấy buổi học');

  const { schedule } = data;
  if (BigInt(schedule.TeacherID) !== BigInt(teacherId)) {
    throw new AppError(403, 'Bạn chỉ có thể điểm danh buổi học do chính mình phụ trách');
  }
  if (schedule.Status === 'CANCELLED') {
    throw new AppError(400, 'Không thể điểm danh buổi học đã bị hủy (CANCELLED)');
  }

  await teacherRepo.saveAttendanceAndMarkDoneTx({
    scheduleId,
    markerUserId: actor.UserID,
    items,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'MARK_ATTENDANCE',
    entityName: 'Schedules',
    entityId: scheduleId,
    oldValues: { Status: schedule.Status },
    newValues: { Status: 'DONE', markedStudentsCount: items.length },
    req,
  });

  return getSessionAttendance(scheduleId, actor);
}

// ===== UC 4.2.16: Scores & Feedback =====
async function getMyClasses(actor) {
  const teacherId = requireTeacherId(actor);
  const classes = await teacherRepo.findTeacherClasses(teacherId);
  return classes.map((c) => ({
    ClassID: c.ClassID,
    ClassCode: c.ClassCode,
    CourseName: c.Course.CourseName,
    CourseCode: c.Course.CourseCode,
    TotalSessions: c.Course.TotalSessions,
    Status: c.Status,
    activeStudentsCount: c.Enrollments.length,
    scoresCount: c._count.Scores,
    schedulesCount: c._count.Schedules,
  }));
}

async function getClassScores(classId, actor) {
  const teacherId = requireTeacherId(actor);
  const myClasses = await teacherRepo.findTeacherClasses(teacherId);
  const allowed = myClasses.some((c) => BigInt(c.ClassID) === BigInt(classId));
  if (!allowed) {
    throw new AppError(403, 'Bạn không được phân công giảng dạy lớp học này');
  }

  const cls = await teacherRepo.findClassScoresData(classId);
  if (!cls) throw new AppError(404, 'Không tìm thấy lớp học');

  return {
    classInfo: {
      ClassID: cls.ClassID,
      ClassCode: cls.ClassCode,
      CourseName: cls.Course.CourseName,
    },
    students: cls.Enrollments.map((e) => e.Student),
    scores: cls.Scores.map((sc) => ({
      ...sc,
      ScoreValue: Number(sc.ScoreValue),
    })),
  };
}

async function recordClassScores(classId, payload, actor, req) {
  const teacherId = requireTeacherId(actor);
  const myClasses = await teacherRepo.findTeacherClasses(teacherId);
  const allowed = myClasses.some((c) => BigInt(c.ClassID) === BigInt(classId));
  if (!allowed) {
    throw new AppError(403, 'Bạn không được phân công giảng dạy lớp học này');
  }

  const examDate = payload.ExamDate
    ? new Date(`${payload.ExamDate}T00:00:00.000Z`)
    : new Date();

  const records = payload.items.map((item) => ({
    ClassID: BigInt(classId),
    StudentID: BigInt(item.StudentID),
    AssessmentType: payload.AssessmentType,
    AssessmentName: payload.AssessmentName.trim(),
    ScoreValue: item.ScoreValue,
    ExamDate: examDate,
    Comment: item.Comment?.trim() || null,
    GradedBy: BigInt(teacherId),
  }));

  const created = await teacherRepo.createScoresBatch(records);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'RECORD_SCORES',
    entityName: 'Scores',
    entityId: classId,
    newValues: {
      AssessmentType: payload.AssessmentType,
      AssessmentName: payload.AssessmentName,
      count: created.length,
    },
    req,
  });

  return created.map((sc) => ({ ...sc, ScoreValue: Number(sc.ScoreValue) }));
}

async function updateScore(scoreId, payload, actor, req) {
  const teacherId = requireTeacherId(actor);
  const existing = await teacherRepo.findScoreById(scoreId);
  if (!existing) throw new AppError(404, 'Không tìm thấy bản ghi điểm');
  if (BigInt(existing.GradedBy) !== BigInt(teacherId)) {
    throw new AppError(403, 'Bạn chỉ có thể chỉnh sửa điểm do chính mình nhập');
  }

  const updated = await teacherRepo.updateScore(scoreId, {
    ScoreValue: payload.ScoreValue !== undefined ? payload.ScoreValue : existing.ScoreValue,
    Comment: payload.Comment !== undefined ? payload.Comment : existing.Comment,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_SCORE',
    entityName: 'Scores',
    entityId: updated.ScoreID,
    oldValues: { ScoreValue: Number(existing.ScoreValue), Comment: existing.Comment },
    newValues: { ScoreValue: Number(updated.ScoreValue), Comment: updated.Comment },
    req,
  });

  return { ...updated, ScoreValue: Number(updated.ScoreValue) };
}

// ===== UC 4.2.17: Teacher Leave / Makeup Requests =====
async function getMyLeaveRequests(actor) {
  const teacherId = requireTeacherId(actor);
  return teacherRepo.findTeacherLeaveRequestsData(teacherId);
}

async function createLeaveRequest(payload, actor, req) {
  const teacherId = requireTeacherId(actor);
  const schedule = await teacherRepo.findScheduleForLeave(payload.ScheduleID);
  if (!schedule) throw new AppError(404, 'Không tìm thấy buổi học');
  if (BigInt(schedule.TeacherID) !== BigInt(teacherId)) {
    throw new AppError(403, 'Buổi học này không thuộc lịch dạy của bạn');
  }
  if (schedule.Status !== 'SCHEDULED') {
    throw new AppError(400, 'Chỉ có thể gửi yêu cầu cho buổi học có trạng thái SCHEDULED');
  }
  if (schedule.LeaveRequests.length > 0) {
    throw new AppError(409, 'Buổi học này đã có yêu cầu báo bận/dạy bù đang chờ duyệt');
  }

  let proposedStartAt = null;
  let proposedEndAt = null;
  if (payload.RequestType === 'MAKEUP') {
    if (!payload.ProposedStartAt || !payload.ProposedEndAt) {
      throw new AppError(400, 'Xin dạy bù bắt buộc nhập thời gian đề xuất (ProposedStartAt & ProposedEndAt)');
    }
    proposedStartAt = new Date(payload.ProposedStartAt);
    proposedEndAt = new Date(payload.ProposedEndAt);
    if (proposedEndAt <= proposedStartAt) {
      throw new AppError(400, 'Giờ kết thúc dạy bù phải lớn hơn giờ bắt đầu');
    }
  }

  if (payload.RequestType === 'SUBSTITUTE' && !payload.SubstituteTeacherID) {
    throw new AppError(400, 'Vui lòng chọn giáo viên dạy thay đề xuất');
  }

  const academicUsers = await teacherRepo.findActiveAcademicUsers();
  const created = await teacherRepo.createTeacherLeaveRequestTx({
    data: {
      TeacherID: BigInt(teacherId),
      ScheduleID: BigInt(payload.ScheduleID),
      RequestType: payload.RequestType,
      ProposedStartAt: proposedStartAt,
      ProposedEndAt: proposedEndAt,
      SubstituteTeacherID: payload.SubstituteTeacherID ? BigInt(payload.SubstituteTeacherID) : null,
      Reason: payload.Reason.trim(),
      Status: 'PENDING',
    },
    academicUserIds: academicUsers.map((u) => u.UserID),
    teacherName: actor.FullName,
    classCode: schedule.Class.ClassCode,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_TEACHER_LEAVE_REQUEST',
    entityName: 'Teacher_Leave_Requests',
    entityId: created.LeaveRequestID,
    newValues: {
      ScheduleID: created.ScheduleID,
      RequestType: created.RequestType,
      Reason: created.Reason,
    },
    req,
  });

  return created;
}

module.exports = {
  getWeeklySchedule,
  getSessionAttendance,
  submitSessionAttendance,
  getMyClasses,
  getClassScores,
  recordClassScores,
  updateScore,
  getMyLeaveRequests,
  createLeaveRequest,
};
