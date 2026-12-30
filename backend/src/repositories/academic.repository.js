const prisma = require('../config/prisma');

const TEACHER_SELECT = {
  TeacherID: true,
  UserID: true,
  Specialization: true,
  HourlyRate: true,
  EmploymentStatus: true,
  User: {
    select: {
      UserID: true,
      Username: true,
      FullName: true,
      Email: true,
      Phone: true,
    },
  },
};

// ===== Courses & Rooms =====
async function findCourses() {
  return prisma.course.findMany({
    include: {
      _count: {
        select: { Classes: true, Invoices: true },
      },
    },
    orderBy: [{ Status: 'asc' }, { CourseCode: 'asc' }],
  });
}

async function findCourseById(courseId) {
  return prisma.course.findUnique({ where: { CourseID: BigInt(courseId) } });
}

async function createCourse(data) {
  return prisma.course.create({ data });
}

async function updateCourse(courseId, data) {
  return prisma.course.update({
    where: { CourseID: BigInt(courseId) },
    data,
  });
}

async function findRooms() {
  return prisma.room.findMany({
    include: {
      _count: {
        select: { Schedules: true },
      },
    },
    orderBy: [{ Location: 'asc' }, { RoomName: 'asc' }],
  });
}

async function findRoomById(roomId) {
  return prisma.room.findUnique({ where: { RoomID: BigInt(roomId) } });
}

async function createRoom(data) {
  return prisma.room.create({ data });
}

async function updateRoom(roomId, data) {
  return prisma.room.update({
    where: { RoomID: BigInt(roomId) },
    data,
  });
}

async function findActiveTeachers() {
  return prisma.teacher.findMany({
    where: { EmploymentStatus: 'ACTIVE' },
    select: TEACHER_SELECT,
    orderBy: { TeacherID: 'asc' },
  });
}

// ===== Classes =====
async function findClasses({ status } = {}) {
  const where = status ? { Status: status } : {};
  return prisma.class.findMany({
    where,
    include: {
      Course: {
        select: {
          CourseID: true,
          CourseCode: true,
          CourseName: true,
          TuitionFee: true,
          TotalSessions: true,
          DurationHours: true,
        },
      },
      Teacher: { select: TEACHER_SELECT },
      Enrollments: {
        select: { EnrollmentID: true, Status: true },
      },
      Schedules: {
        where: { Status: { not: 'CANCELLED' } },
        select: {
          ScheduleID: true,
          Status: true,
          Room: { select: { RoomID: true, RoomName: true, Capacity: true } },
        },
      },
    },
    orderBy: [{ StartDate: 'desc' }, { ClassID: 'desc' }],
  });
}

async function findClassById(classId) {
  return prisma.class.findUnique({
    where: { ClassID: BigInt(classId) },
    include: {
      Course: true,
      Teacher: { select: TEACHER_SELECT },
      Enrollments: {
        where: { Status: 'ACTIVE' },
        select: { EnrollmentID: true },
      },
      Schedules: {
        where: { Status: { not: 'CANCELLED' } },
        include: {
          Room: { select: { RoomID: true, RoomName: true, Capacity: true } },
        },
      },
    },
  });
}

async function createClass(data) {
  return prisma.class.create({
    data,
    include: {
      Course: true,
      Teacher: { select: TEACHER_SELECT },
    },
  });
}

async function updateClass(classId, data) {
  return prisma.class.update({
    where: { ClassID: BigInt(classId) },
    data,
    include: {
      Course: true,
      Teacher: { select: TEACHER_SELECT },
    },
  });
}

// ===== Schedules & Conflict Check =====
async function findConflictingSchedules({ roomId, teacherId, startAt, endAt, excludeScheduleId }) {
  const orConditions = [];
  if (roomId !== null && roomId !== undefined) {
    orConditions.push({ RoomID: BigInt(roomId) });
  }
  if (teacherId !== null && teacherId !== undefined) {
    orConditions.push({ TeacherID: BigInt(teacherId) });
  }
  if (orConditions.length === 0) return [];

  const where = {
    Status: { not: 'CANCELLED' },
    StartAt: { lt: endAt },
    EndAt: { gt: startAt },
    OR: orConditions,
  };

  if (excludeScheduleId !== null && excludeScheduleId !== undefined) {
    where.ScheduleID = { not: BigInt(excludeScheduleId) };
  }

  return prisma.schedule.findMany({
    where,
    include: {
      Class: {
        select: {
          ClassID: true,
          ClassCode: true,
          Course: { select: { CourseName: true } },
        },
      },
      Room: {
        select: { RoomID: true, RoomName: true, Location: true },
      },
      Teacher: { select: TEACHER_SELECT },
    },
    orderBy: { StartAt: 'asc' },
  });
}

async function findSchedules({ where }) {
  return prisma.schedule.findMany({
    where,
    include: {
      Class: {
        select: {
          ClassID: true,
          ClassCode: true,
          Course: { select: { CourseID: true, CourseCode: true, CourseName: true } },
        },
      },
      Room: { select: { RoomID: true, RoomName: true, Location: true, RoomType: true, Capacity: true } },
      Teacher: { select: TEACHER_SELECT },
      PayrollDetail: { select: { PayrollDetailID: true } },
      _count: { select: { Attendances: true } },
    },
    orderBy: { StartAt: 'asc' },
  });
}

async function findScheduleById(scheduleId) {
  return prisma.schedule.findUnique({
    where: { ScheduleID: BigInt(scheduleId) },
    include: {
      Class: {
        include: {
          Enrollments: {
            where: { Status: 'ACTIVE' },
            select: { EnrollmentID: true },
          },
        },
      },
      Room: true,
      Teacher: { select: TEACHER_SELECT },
      PayrollDetail: { select: { PayrollDetailID: true } },
    },
  });
}

async function createSchedule(data) {
  return prisma.schedule.create({
    data,
    include: {
      Class: { select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } } },
      Room: { select: { RoomID: true, RoomName: true, Location: true, Capacity: true } },
      Teacher: { select: TEACHER_SELECT },
    },
  });
}

async function updateSchedule(scheduleId, data) {
  return prisma.schedule.update({
    where: { ScheduleID: BigInt(scheduleId) },
    data,
    include: {
      Class: { select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } } },
      Room: { select: { RoomID: true, RoomName: true, Location: true, Capacity: true } },
      Teacher: { select: TEACHER_SELECT },
    },
  });
}

// ===== Enrollments & Tuition Eligibility =====
async function getMinTuitionRatio() {
  const row = await prisma.systemSetting.findUnique({
    where: { SettingKey: 'MIN_TUITION_RATIO_FOR_ENROLL' },
    select: { SettingValue: true },
  });
  const parsed = row ? Number(row.SettingValue) : 0.5;
  return Number.isNaN(parsed) ? 0.5 : parsed;
}

async function findClassRosterData(classId) {
  const cls = await prisma.class.findUnique({
    where: { ClassID: BigInt(classId) },
    include: {
      Course: true,
      Teacher: { select: TEACHER_SELECT },
      Schedules: {
        where: { Status: { not: 'CANCELLED' }, RoomID: { not: null } },
        select: {
          Room: { select: { RoomID: true, RoomName: true, Capacity: true } },
        },
      },
      Enrollments: {
        orderBy: [{ Status: 'asc' }, { EnrolledAt: 'desc' }],
        include: {
          Student: {
            include: {
              Invoices: {
                include: {
                  Payments: {
                    where: { Status: 'SUCCESS' },
                    select: { Amount: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!cls) return null;

  const candidateStudents = await prisma.student.findMany({
    where: { Status: 'ACTIVE' },
    include: {
      Invoices: {
        where: { CourseID: cls.CourseID },
        include: {
          Payments: {
            where: { Status: 'SUCCESS' },
            select: { Amount: true },
          },
        },
      },
      Enrollments: {
        where: {
          ClassID: cls.ClassID,
          Status: { in: ['ACTIVE', 'PENDING', 'PAUSED'] },
        },
        select: { EnrollmentID: true, Status: true },
      },
    },
    orderBy: { FullName: 'asc' },
  });

  return { cls, candidateStudents };
}

async function findStudentWithCourseInvoices(studentId, courseId) {
  return prisma.student.findUnique({
    where: { StudentID: BigInt(studentId) },
    include: {
      Invoices: {
        where: { CourseID: BigInt(courseId) },
        include: {
          Payments: {
            where: { Status: 'SUCCESS' },
            select: { Amount: true },
          },
        },
        orderBy: { IssuedAt: 'desc' },
      },
    },
  });
}

async function findExistingEnrollment(studentId, classId) {
  return prisma.enrollment.findFirst({
    where: {
      StudentID: BigInt(studentId),
      ClassID: BigInt(classId),
      Status: { in: ['ACTIVE', 'PENDING'] },
    },
  });
}

async function createEnrollmentTx({ studentId, classId, status, linkInvoiceId }) {
  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.create({
      data: {
        StudentID: BigInt(studentId),
        ClassID: BigInt(classId),
        Status: status,
      },
      include: {
        Student: { select: { StudentID: true, FullName: true, Phone: true } },
        Class: { select: { ClassID: true, ClassCode: true } },
      },
    });

    if (linkInvoiceId) {
      await tx.invoice.update({
        where: { InvoiceID: BigInt(linkInvoiceId) },
        data: { EnrollmentID: enrollment.EnrollmentID },
      });
    }

    return enrollment;
  });
}

async function findEnrollmentById(enrollmentId) {
  return prisma.enrollment.findUnique({
    where: { EnrollmentID: BigInt(enrollmentId) },
    include: {
      Student: true,
      Class: {
        include: {
          Course: true,
          Enrollments: {
            where: { Status: 'ACTIVE' },
            select: { EnrollmentID: true },
          },
          Schedules: {
            where: { Status: { not: 'CANCELLED' }, RoomID: { not: null } },
            select: {
              Room: { select: { RoomID: true, RoomName: true, Capacity: true } },
            },
          },
        },
      },
    },
  });
}

async function updateEnrollmentStatus(enrollmentId, status, leftAt = null) {
  return prisma.enrollment.update({
    where: { EnrollmentID: BigInt(enrollmentId) },
    data: {
      Status: status,
      LeftAt: leftAt,
    },
    include: {
      Student: { select: { StudentID: true, FullName: true } },
      Class: { select: { ClassID: true, ClassCode: true } },
    },
  });
}

// ===== Requests Approval (UC 4.2.13) =====
async function findStudentRequests({ status } = {}) {
  const where = status ? { Status: status } : {};
  return prisma.studentRequest.findMany({
    where,
    include: {
      Student: { select: { StudentID: true, FullName: true, Phone: true, Status: true } },
      Submitter: { select: { UserID: true, Username: true, FullName: true, Role: true } },
      Enrollment: {
        include: {
          Class: { select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } } },
        },
      },
      TargetClass: {
        select: { ClassID: true, ClassCode: true, MaxStudents: true, Course: { select: { CourseName: true } } },
      },
      Reviewer: { select: { UserID: true, Username: true, FullName: true } },
    },
    orderBy: [{ Status: 'asc' }, { CreatedAt: 'desc' }],
  });
}

async function findStudentRequestById(requestId) {
  return prisma.studentRequest.findUnique({
    where: { RequestID: BigInt(requestId) },
    include: {
      Student: true,
      Submitter: { select: { UserID: true, FullName: true } },
      Enrollment: {
        include: { Class: true },
      },
      TargetClass: {
        include: {
          Enrollments: {
            where: { Status: 'ACTIVE' },
            select: { EnrollmentID: true },
          },
        },
      },
    },
  });
}

async function reviewStudentRequestTx({
  requestId,
  decision,
  reviewNote,
  reviewerId,
  pauseEnrollmentId,
  pauseStudentId,
  transferAction,
  notifyUserId,
  notifyTitle,
  notifyMessage,
}) {
  return prisma.$transaction(async (tx) => {
    const updatedReq = await tx.studentRequest.update({
      where: { RequestID: BigInt(requestId) },
      data: {
        Status: decision,
        ReviewedBy: BigInt(reviewerId),
        ReviewNote: reviewNote || null,
        ReviewedAt: new Date(),
      },
    });

    if (decision === 'APPROVED') {
      if (pauseEnrollmentId) {
        await tx.enrollment.update({
          where: { EnrollmentID: BigInt(pauseEnrollmentId) },
          data: { Status: 'PAUSED', LeftAt: new Date() },
        });
      }
      if (pauseStudentId) {
        const remainingActive = await tx.enrollment.count({
          where: { StudentID: BigInt(pauseStudentId), Status: 'ACTIVE' },
        });
        if (remainingActive === 0) {
          await tx.student.update({
            where: { StudentID: BigInt(pauseStudentId) },
            data: { Status: 'PAUSED' },
          });
        }
      }
      if (transferAction) {
        await tx.enrollment.update({
          where: { EnrollmentID: BigInt(transferAction.fromEnrollmentId) },
          data: { Status: 'TRANSFERRED', LeftAt: new Date() },
        });
        await tx.enrollment.create({
          data: {
            StudentID: BigInt(transferAction.studentId),
            ClassID: BigInt(transferAction.targetClassId),
            Status: 'ACTIVE',
          },
        });
      }
    }

    await tx.notification.create({
      data: {
        UserID: BigInt(notifyUserId),
        Channel: 'IN_APP',
        Title: notifyTitle,
        Message: notifyMessage,
        RelatedEntity: 'Student_Requests',
        RelatedID: BigInt(requestId),
        Status: 'SENT',
        IsRead: false,
      },
    });

    return updatedReq;
  });
}

async function findTeacherLeaveRequests({ status } = {}) {
  const where = status ? { Status: status } : {};
  return prisma.teacherLeaveRequest.findMany({
    where,
    include: {
      Teacher: { select: TEACHER_SELECT },
      SubstituteTeacher: { select: TEACHER_SELECT },
      Schedule: {
        include: {
          Class: { select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } } },
          Room: { select: { RoomID: true, RoomName: true, Location: true } },
        },
      },
      Reviewer: { select: { UserID: true, Username: true, FullName: true } },
    },
    orderBy: [{ Status: 'asc' }, { CreatedAt: 'desc' }],
  });
}

async function findTeacherLeaveRequestById(leaveRequestId) {
  return prisma.teacherLeaveRequest.findUnique({
    where: { LeaveRequestID: BigInt(leaveRequestId) },
    include: {
      Teacher: { select: TEACHER_SELECT },
      SubstituteTeacher: { select: TEACHER_SELECT },
      Schedule: {
        include: {
          Class: true,
          Room: true,
        },
      },
    },
  });
}

async function reviewTeacherLeaveRequestTx({
  leaveRequestId,
  decision,
  reviewNote,
  reviewerId,
  scheduleAction,
  notifyUserId,
  notifyTitle,
  notifyMessage,
}) {
  return prisma.$transaction(async (tx) => {
    const updatedReq = await tx.teacherLeaveRequest.update({
      where: { LeaveRequestID: BigInt(leaveRequestId) },
      data: {
        Status: decision,
        ReviewedBy: BigInt(reviewerId),
        ReviewNote: reviewNote || null,
        ReviewedAt: new Date(),
      },
    });

    let createdMakeupSchedule = null;
    if (decision === 'APPROVED' && scheduleAction) {
      if (scheduleAction.type === 'LEAVE') {
        await tx.schedule.update({
          where: { ScheduleID: BigInt(scheduleAction.scheduleId) },
          data: { Status: 'CANCELLED' },
        });
      } else if (scheduleAction.type === 'SUBSTITUTE') {
        await tx.schedule.update({
          where: { ScheduleID: BigInt(scheduleAction.scheduleId) },
          data: { TeacherID: BigInt(scheduleAction.substituteTeacherId) },
        });
      } else if (scheduleAction.type === 'MAKEUP') {
        await tx.schedule.update({
          where: { ScheduleID: BigInt(scheduleAction.scheduleId) },
          data: { Status: 'CANCELLED' },
        });
        createdMakeupSchedule = await tx.schedule.create({
          data: {
            ClassID: BigInt(scheduleAction.classId),
            RoomID: scheduleAction.roomId ? BigInt(scheduleAction.roomId) : null,
            TeacherID: BigInt(scheduleAction.teacherId),
            StartAt: scheduleAction.proposedStartAt,
            EndAt: scheduleAction.proposedEndAt,
            SessionType: 'MAKEUP',
            Status: 'SCHEDULED',
          },
        });
      }
    }

    await tx.notification.create({
      data: {
        UserID: BigInt(notifyUserId),
        Channel: 'IN_APP',
        Title: notifyTitle,
        Message: notifyMessage,
        RelatedEntity: 'Teacher_Leave_Requests',
        RelatedID: BigInt(leaveRequestId),
        Status: 'SENT',
        IsRead: false,
      },
    });

    return { updatedReq, createdMakeupSchedule };
  });
}

module.exports = {
  findCourses,
  findCourseById,
  createCourse,
  updateCourse,
  findRooms,
  findRoomById,
  createRoom,
  updateRoom,
  findActiveTeachers,
  findClasses,
  findClassById,
  createClass,
  updateClass,
  findConflictingSchedules,
  findSchedules,
  findScheduleById,
  createSchedule,
  updateSchedule,
  getMinTuitionRatio,
  findClassRosterData,
  findStudentWithCourseInvoices,
  findExistingEnrollment,
  createEnrollmentTx,
  findEnrollmentById,
  updateEnrollmentStatus,
  findStudentRequests,
  findStudentRequestById,
  reviewStudentRequestTx,
  findTeacherLeaveRequests,
  findTeacherLeaveRequestById,
  reviewTeacherLeaveRequestTx,
};
