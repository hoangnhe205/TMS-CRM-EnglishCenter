const prisma = require('../config/prisma');

async function findTeacherSchedules({ teacherId, weekStart, weekEnd }) {
  return prisma.schedule.findMany({
    where: {
      TeacherID: BigInt(teacherId),
      StartAt: {
        gte: weekStart,
        lt: weekEnd,
      },
    },
    include: {
      Class: {
        select: {
          ClassID: true,
          ClassCode: true,
          Course: {
            select: {
              CourseID: true,
              CourseCode: true,
              CourseName: true,
              TotalSessions: true,
              DurationHours: true,
            },
          },
          Enrollments: {
            where: { Status: 'ACTIVE' },
            select: { EnrollmentID: true },
          },
        },
      },
      Room: {
        select: {
          RoomID: true,
          RoomName: true,
          Location: true,
          RoomType: true,
        },
      },
      LeaveRequests: {
        where: { Status: 'PENDING' },
        select: { LeaveRequestID: true, RequestType: true, Status: true },
      },
      _count: {
        select: { Attendances: true },
      },
    },
    orderBy: { StartAt: 'asc' },
  });
}

async function findScheduleForAttendance(scheduleId) {
  const schedule = await prisma.schedule.findUnique({
    where: { ScheduleID: BigInt(scheduleId) },
    include: {
      Class: {
        include: {
          Course: true,
          Enrollments: {
            where: { Status: 'ACTIVE' },
            include: {
              Student: {
                select: {
                  StudentID: true,
                  FullName: true,
                  Phone: true,
                  GuardianPhone: true,
                },
              },
            },
            orderBy: { StudentID: 'asc' },
          },
        },
      },
      Room: true,
      Attendances: true,
    },
  });

  if (!schedule) return null;

  const [doneSessionsCount, classAttendances] = await Promise.all([
    prisma.schedule.count({
      where: {
        ClassID: schedule.ClassID,
        Status: 'DONE',
      },
    }),
    prisma.attendance.findMany({
      where: {
        Schedule: { ClassID: schedule.ClassID },
      },
      select: {
        StudentID: true,
        Status: true,
      },
    }),
  ]);

  return { schedule, doneSessionsCount, classAttendances };
}

async function saveAttendanceAndMarkDoneTx({ scheduleId, markerUserId, items }) {
  return prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.attendance.upsert({
        where: {
          ScheduleID_StudentID: {
            ScheduleID: BigInt(scheduleId),
            StudentID: BigInt(item.StudentID),
          },
        },
        update: {
          Status: item.Status,
          Note: item.Note || null,
          MarkedBy: BigInt(markerUserId),
          MarkedAt: new Date(),
        },
        create: {
          ScheduleID: BigInt(scheduleId),
          StudentID: BigInt(item.StudentID),
          Status: item.Status,
          Note: item.Note || null,
          MarkedBy: BigInt(markerUserId),
          MarkedAt: new Date(),
        },
      });
    }

    const updatedSchedule = await tx.schedule.update({
      where: { ScheduleID: BigInt(scheduleId) },
      data: { Status: 'DONE' },
      select: { ScheduleID: true, Status: true },
    });

    return updatedSchedule;
  });
}

async function findTeacherClasses(teacherId) {
  const tBig = BigInt(teacherId);
  return prisma.class.findMany({
    where: {
      OR: [
        { TeacherID: tBig },
        { Schedules: { some: { TeacherID: tBig } } },
      ],
    },
    include: {
      Course: {
        select: {
          CourseID: true,
          CourseCode: true,
          CourseName: true,
          TotalSessions: true,
        },
      },
      Enrollments: {
        where: { Status: 'ACTIVE' },
        select: { EnrollmentID: true },
      },
      _count: {
        select: { Scores: true, Schedules: true },
      },
    },
    orderBy: { ClassCode: 'asc' },
  });
}

async function findClassScoresData(classId) {
  const cls = await prisma.class.findUnique({
    where: { ClassID: BigInt(classId) },
    include: {
      Course: {
        select: { CourseID: true, CourseCode: true, CourseName: true },
      },
      Enrollments: {
        where: { Status: 'ACTIVE' },
        include: {
          Student: {
            select: { StudentID: true, FullName: true, Phone: true },
          },
        },
        orderBy: { StudentID: 'asc' },
      },
      Scores: {
        orderBy: [{ ExamDate: 'desc' }, { ScoreID: 'desc' }],
        include: {
          Student: {
            select: { StudentID: true, FullName: true },
          },
        },
      },
      Schedules: {
        where: { Status: 'DONE' },
        select: { ScheduleID: true },
      },
    },
  });
  return cls;
}

async function createScoresBatch(records) {
  return prisma.$transaction(async (tx) => {
    const created = [];
    for (const rec of records) {
      created.push(
        await tx.score.create({
          data: rec,
          include: {
            Student: { select: { StudentID: true, FullName: true } },
          },
        })
      );
    }
    return created;
  });
}

async function findScoreById(scoreId) {
  return prisma.score.findUnique({
    where: { ScoreID: BigInt(scoreId) },
  });
}

async function updateScore(scoreId, data) {
  return prisma.score.update({
    where: { ScoreID: BigInt(scoreId) },
    data,
    include: {
      Student: { select: { StudentID: true, FullName: true } },
    },
  });
}

async function findTeacherLeaveRequestsData(teacherId) {
  const tBig = BigInt(teacherId);
  const now = new Date();

  const [requests, upcomingSchedules, colleagueTeachers] = await Promise.all([
    prisma.teacherLeaveRequest.findMany({
      where: { TeacherID: tBig },
      include: {
        Schedule: {
          include: {
            Class: {
              select: {
                ClassID: true,
                ClassCode: true,
                Course: { select: { CourseName: true } },
              },
            },
            Room: { select: { RoomID: true, RoomName: true, Location: true } },
          },
        },
        SubstituteTeacher: {
          select: {
            TeacherID: true,
            User: { select: { FullName: true } },
          },
        },
        Reviewer: { select: { FullName: true, Username: true } },
      },
      orderBy: { CreatedAt: 'desc' },
    }),
    prisma.schedule.findMany({
      where: {
        TeacherID: tBig,
        Status: 'SCHEDULED',
        EndAt: { gte: now },
      },
      include: {
        Class: { select: { ClassID: true, ClassCode: true, Course: { select: { CourseName: true } } } },
        Room: { select: { RoomID: true, RoomName: true } },
      },
      orderBy: { StartAt: 'asc' },
    }),
    prisma.teacher.findMany({
      where: {
        EmploymentStatus: 'ACTIVE',
        TeacherID: { not: tBig },
      },
      select: {
        TeacherID: true,
        Specialization: true,
        User: { select: { FullName: true } },
      },
      orderBy: { TeacherID: 'asc' },
    }),
  ]);

  return { requests, upcomingSchedules, colleagueTeachers };
}

async function findScheduleForLeave(scheduleId) {
  return prisma.schedule.findUnique({
    where: { ScheduleID: BigInt(scheduleId) },
    include: {
      Class: { select: { ClassID: true, ClassCode: true } },
      LeaveRequests: {
        where: { Status: 'PENDING' },
        select: { LeaveRequestID: true },
      },
    },
  });
}

async function findActiveAcademicUsers() {
  return prisma.user.findMany({
    where: { Role: 'ACADEMIC', Status: 'ACTIVE' },
    select: { UserID: true },
  });
}

async function createTeacherLeaveRequestTx({ data, academicUserIds, teacherName, classCode }) {
  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.teacherLeaveRequest.create({
      data,
      include: {
        Schedule: {
          include: {
            Class: { select: { ClassCode: true } },
          },
        },
      },
    });

    if (academicUserIds.length > 0) {
      await tx.notification.createMany({
        data: academicUserIds.map((uid) => ({
          UserID: uid,
          Channel: 'IN_APP',
          Title: `Yêu cầu ${data.RequestType} mới từ GV`,
          Message: `Giáo viên ${teacherName} vừa gửi yêu cầu ${data.RequestType} cho lớp ${classCode}.`,
          RelatedEntity: 'Teacher_Leave_Requests',
          RelatedID: reqRecord.LeaveRequestID,
          Status: 'SENT',
          IsRead: false,
        })),
      });
    }

    return reqRecord;
  });
}

module.exports = {
  findTeacherSchedules,
  findScheduleForAttendance,
  saveAttendanceAndMarkDoneTx,
  findTeacherClasses,
  findClassScoresData,
  createScoresBatch,
  findScoreById,
  updateScore,
  findTeacherLeaveRequestsData,
  findScheduleForLeave,
  findActiveAcademicUsers,
  createTeacherLeaveRequestTx,
};
