const { z } = require('zod');
const academicService = require('../services/academic.service');
const AppError = require('../utils/appError');

const courseCreateSchema = z.object({
  CourseCode: z.string().trim().min(2).max(50),
  CourseName: z.string().trim().min(2).max(200),
  Description: z.string().optional().nullable(),
  TuitionFee: z.coerce.number().min(0),
  TotalSessions: z.coerce.number().int().positive(),
  DurationHours: z.coerce.number().positive(),
  RateFactor: z.coerce.number().positive().optional(),
  Status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const courseUpdateSchema = courseCreateSchema.omit({ CourseCode: true }).partial();

const roomCreateSchema = z.object({
  RoomName: z.string().trim().min(1).max(100),
  Location: z.string().trim().min(1).max(150),
  RoomType: z.enum(['PHYSICAL', 'ONLINE']),
  Capacity: z.coerce.number().int().positive(),
  Status: z.enum(['AVAILABLE', 'MAINTENANCE']).optional(),
});

const roomUpdateSchema = roomCreateSchema.partial();

const classCreateSchema = z.object({
  CourseID: z.coerce.number().int().positive(),
  TeacherID: z.coerce.number().int().positive().optional().nullable(),
  ClassCode: z.string().trim().min(2).max(50),
  StartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  EndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  MaxStudents: z.coerce.number().int().positive(),
  Status: z.enum(['PLANNED', 'OPEN', 'FINISHED', 'CANCELLED']).optional(),
});

const classUpdateSchema = classCreateSchema.omit({ ClassCode: true, CourseID: true }).partial();

const scheduleConflictSchema = z.object({
  RoomID: z.coerce.number().int().positive().optional().nullable(),
  TeacherID: z.coerce.number().int().positive(),
  StartAt: z.string().min(1),
  EndAt: z.string().min(1),
  excludeScheduleId: z.coerce.number().int().positive().optional().nullable(),
});

const scheduleCreateSchema = z.object({
  ClassID: z.coerce.number().int().positive(),
  RoomID: z.coerce.number().int().positive().optional().nullable(),
  TeacherID: z.coerce.number().int().positive(),
  StartAt: z.string().min(1),
  EndAt: z.string().min(1),
  SessionType: z.enum(['REGULAR', 'MAKEUP']).optional(),
});

const scheduleUpdateSchema = z.object({
  RoomID: z.coerce.number().int().positive().optional().nullable(),
  TeacherID: z.coerce.number().int().positive().optional(),
  StartAt: z.string().optional(),
  EndAt: z.string().optional(),
  SessionType: z.enum(['REGULAR', 'MAKEUP']).optional(),
  Status: z.enum(['SCHEDULED', 'DONE', 'CANCELLED']).optional(),
});

const enrollSchema = z.object({
  StudentID: z.coerce.number().int().positive(),
  Status: z.enum(['PENDING', 'ACTIVE']).optional(),
});

const enrollmentStatusSchema = z.object({
  Status: z.enum(['PENDING', 'ACTIVE', 'PAUSED', 'TRANSFERRED', 'COMPLETED', 'CANCELLED']),
});

const reviewStudentReqSchema = z.object({
  Decision: z.enum(['APPROVED', 'REJECTED']),
  ReviewNote: z.string().optional().nullable(),
});

const reviewTeacherLeaveSchema = z.object({
  Decision: z.enum(['APPROVED', 'REJECTED']),
  ReviewNote: z.string().optional().nullable(),
  SubstituteTeacherID: z.coerce.number().int().positive().optional().nullable(),
  RoomID: z.coerce.number().int().positive().optional().nullable(),
});

function parseId(val) {
  if (!/^\d+$/.test(String(val))) throw new AppError(400, 'ID không hợp lệ');
  return val;
}

// Courses & Rooms
async function getCourses(req, res, next) {
  try {
    const items = await academicService.listCourses();
    res.json({ success: true, message: 'Lấy danh mục khóa học thành công', data: { items } });
  } catch (e) { next(e); }
}

async function createCourse(req, res, next) {
  try {
    const course = await academicService.createCourse(courseCreateSchema.parse(req.body), req.user, req);
    res.status(201).json({ success: true, message: 'Tạo khóa học thành công', data: { course } });
  } catch (e) { next(e); }
}

async function updateCourse(req, res, next) {
  try {
    const course = await academicService.updateCourse(parseId(req.params.id), courseUpdateSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Cập nhật khóa học thành công', data: { course } });
  } catch (e) { next(e); }
}

async function getRooms(req, res, next) {
  try {
    const items = await academicService.listRooms();
    res.json({ success: true, message: 'Lấy danh sách phòng học thành công', data: { items } });
  } catch (e) { next(e); }
}

async function createRoom(req, res, next) {
  try {
    const room = await academicService.createRoom(roomCreateSchema.parse(req.body), req.user, req);
    res.status(201).json({ success: true, message: 'Tạo phòng học thành công', data: { room } });
  } catch (e) { next(e); }
}

async function updateRoom(req, res, next) {
  try {
    const room = await academicService.updateRoom(parseId(req.params.id), roomUpdateSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Cập nhật phòng học thành công', data: { room } });
  } catch (e) { next(e); }
}

async function getTeachers(req, res, next) {
  try {
    const items = await academicService.listTeachers();
    res.json({ success: true, message: 'Lấy danh sách giáo viên thành công', data: { items } });
  } catch (e) { next(e); }
}

// Classes & Schedules
async function getClasses(req, res, next) {
  try {
    const items = await academicService.listClasses({ status: req.query.status });
    res.json({ success: true, message: 'Lấy danh sách lớp học thành công', data: { items } });
  } catch (e) { next(e); }
}

async function createClass(req, res, next) {
  try {
    const cls = await academicService.createClass(classCreateSchema.parse(req.body), req.user, req);
    res.status(201).json({ success: true, message: 'Mở lớp học mới thành công', data: { classItem: cls } });
  } catch (e) { next(e); }
}

async function updateClass(req, res, next) {
  try {
    const cls = await academicService.updateClass(parseId(req.params.id), classUpdateSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Cập nhật lớp học thành công', data: { classItem: cls } });
  } catch (e) { next(e); }
}

async function getSchedules(req, res, next) {
  try {
    const items = await academicService.listSchedules(req.query);
    res.json({ success: true, message: 'Lấy thời khóa biểu thành công', data: { items } });
  } catch (e) { next(e); }
}

async function checkConflict(req, res, next) {
  try {
    const data = await academicService.checkScheduleConflict(scheduleConflictSchema.parse(req.body));
    res.json({
      success: true,
      message: data.hasConflict ? 'Phát hiện xung đột lịch học' : 'Lịch học hợp lệ, không có xung đột',
      data,
    });
  } catch (e) { next(e); }
}

async function createSchedule(req, res, next) {
  try {
    const schedule = await academicService.createSchedule(scheduleCreateSchema.parse(req.body), req.user, req);
    res.status(201).json({ success: true, message: 'Xếp lịch học thành công', data: { schedule } });
  } catch (e) { next(e); }
}

async function updateSchedule(req, res, next) {
  try {
    const schedule = await academicService.updateSchedule(parseId(req.params.id), scheduleUpdateSchema.parse(req.body), req.user, req);
    res.json({ success: true, message: 'Cập nhật lịch học thành công', data: { schedule } });
  } catch (e) { next(e); }
}

// Roster & Enrollments
async function getClassRoster(req, res, next) {
  try {
    const data = await academicService.getClassRoster(parseId(req.params.classId));
    res.json({ success: true, message: 'Lấy danh sách học viên lớp học thành công', data });
  } catch (e) { next(e); }
}

async function enrollStudent(req, res, next) {
  try {
    const enrollment = await academicService.enrollStudent(
      parseId(req.params.classId),
      enrollSchema.parse(req.body),
      req.user,
      req
    );
    res.status(201).json({ success: true, message: 'Phân bổ học viên vào lớp thành công', data: { enrollment } });
  } catch (e) { next(e); }
}

async function updateEnrollmentStatus(req, res, next) {
  try {
    const enrollment = await academicService.updateEnrollmentStatus(
      parseId(req.params.id),
      enrollmentStatusSchema.parse(req.body),
      req.user,
      req
    );
    res.json({ success: true, message: 'Cập nhật trạng thái ghi danh thành công', data: { enrollment } });
  } catch (e) { next(e); }
}

// Approvals
async function getRequests(req, res, next) {
  try {
    const data = await academicService.listAllRequests({ status: req.query.status || undefined });
    res.json({ success: true, message: 'Lấy danh sách yêu cầu cần duyệt thành công', data });
  } catch (e) { next(e); }
}

async function reviewStudentRequest(req, res, next) {
  try {
    const result = await academicService.reviewStudentRequest(
      parseId(req.params.id),
      reviewStudentReqSchema.parse(req.body),
      req.user,
      req
    );
    res.json({ success: true, message: 'Đã xử lý đơn yêu cầu học viên', data: result });
  } catch (e) { next(e); }
}

async function reviewTeacherLeaveRequest(req, res, next) {
  try {
    const result = await academicService.reviewTeacherLeaveRequest(
      parseId(req.params.id),
      reviewTeacherLeaveSchema.parse(req.body),
      req.user,
      req
    );
    res.json({ success: true, message: 'Đã xử lý đơn báo bận/dạy bù của giáo viên', data: result });
  } catch (e) { next(e); }
}

module.exports = {
  getCourses,
  createCourse,
  updateCourse,
  getRooms,
  createRoom,
  updateRoom,
  getTeachers,
  getClasses,
  createClass,
  updateClass,
  getSchedules,
  checkConflict,
  createSchedule,
  updateSchedule,
  getClassRoster,
  enrollStudent,
  updateEnrollmentStatus,
  getRequests,
  reviewStudentRequest,
  reviewTeacherLeaveRequest,
};
