const { z } = require('zod');
const teacherService = require('../services/teacher.service');
const AppError = require('../utils/appError');

const attendanceSubmitSchema = z.object({
  items: z
    .array(
      z.object({
        StudentID: z.coerce.number().int().positive(),
        Status: z.enum(['PRESENT', 'EXCUSED', 'ABSENT', 'LATE']),
        Note: z.string().max(255).optional().nullable(),
      })
    )
    .min(1, 'Cần ít nhất 1 học viên để điểm danh'),
});

const scoreBatchSchema = z.object({
  AssessmentType: z.enum(['QUIZ', 'MIDTERM', 'FINAL', 'OTHER']),
  AssessmentName: z.string().trim().min(2).max(150),
  ExamDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  items: z
    .array(
      z.object({
        StudentID: z.coerce.number().int().positive(),
        ScoreValue: z.coerce
          .number()
          .min(0, 'Điểm phải >= 0')
          .max(10, 'Điểm phải <= 10'),
        Comment: z.string().optional().nullable(),
      })
    )
    .min(1, 'Vui lòng nhập điểm cho ít nhất 1 học viên'),
});

const scoreUpdateSchema = z.object({
  ScoreValue: z.coerce.number().min(0).max(10).optional(),
  Comment: z.string().optional().nullable(),
});

const leaveRequestSchema = z.object({
  ScheduleID: z.coerce.number().int().positive(),
  RequestType: z.enum(['LEAVE', 'MAKEUP', 'SUBSTITUTE']),
  ProposedStartAt: z.string().optional().nullable().or(z.literal('')),
  ProposedEndAt: z.string().optional().nullable().or(z.literal('')),
  SubstituteTeacherID: z.coerce.number().int().positive().optional().nullable(),
  Reason: z.string().trim().min(5, 'Vui lòng nhập lý do tối thiểu 5 ký tự'),
});

function parseId(val) {
  if (!/^\d+$/.test(String(val))) throw new AppError(400, 'ID không hợp lệ');
  return val;
}

async function getSchedules(req, res, next) {
  try {
    const data = await teacherService.getWeeklySchedule({ weekStart: req.query.weekStart }, req.user);
    res.json({ success: true, message: 'Lấy lịch giảng dạy tuần thành công', data });
  } catch (e) { next(e); }
}

async function getAttendance(req, res, next) {
  try {
    const data = await teacherService.getSessionAttendance(parseId(req.params.scheduleId), req.user);
    res.json({ success: true, message: 'Lấy danh sách điểm danh thành công', data });
  } catch (e) { next(e); }
}

async function submitAttendance(req, res, next) {
  try {
    const data = await teacherService.submitSessionAttendance(
      parseId(req.params.scheduleId),
      attendanceSubmitSchema.parse(req.body),
      req.user,
      req
    );
    res.json({
      success: true,
      message: 'Đã lưu điểm danh và cập nhật trạng thái buổi học thành DONE',
      data,
    });
  } catch (e) { next(e); }
}

async function getClasses(req, res, next) {
  try {
    const items = await teacherService.getMyClasses(req.user);
    res.json({ success: true, message: 'Lấy danh sách lớp giảng dạy thành công', data: { items } });
  } catch (e) { next(e); }
}

async function getClassScores(req, res, next) {
  try {
    const data = await teacherService.getClassScores(parseId(req.params.classId), req.user);
    res.json({ success: true, message: 'Lấy bảng điểm lớp thành công', data });
  } catch (e) { next(e); }
}

async function recordScores(req, res, next) {
  try {
    const items = await teacherService.recordClassScores(
      parseId(req.params.classId),
      scoreBatchSchema.parse(req.body),
      req.user,
      req
    );
    res.status(201).json({ success: true, message: 'Đã lưu bảng điểm & nhận xét', data: { items } });
  } catch (e) { next(e); }
}

async function updateScore(req, res, next) {
  try {
    const score = await teacherService.updateScore(
      parseId(req.params.scoreId),
      scoreUpdateSchema.parse(req.body),
      req.user,
      req
    );
    res.json({ success: true, message: 'Đã cập nhật điểm học viên', data: { score } });
  } catch (e) { next(e); }
}

async function getLeaveRequests(req, res, next) {
  try {
    const data = await teacherService.getMyLeaveRequests(req.user);
    res.json({ success: true, message: 'Lấy danh sách đơn báo bận/dạy bù thành công', data });
  } catch (e) { next(e); }
}

async function createLeaveRequest(req, res, next) {
  try {
    const parsed = leaveRequestSchema.parse(req.body);
    const request = await teacherService.createLeaveRequest(
      {
        ...parsed,
        ProposedStartAt: parsed.ProposedStartAt || null,
        ProposedEndAt: parsed.ProposedEndAt || null,
      },
      req.user,
      req
    );
    res.status(201).json({
      success: true,
      message: 'Đã gửi đơn báo bận/dạy bù đến Giáo vụ',
      data: { request },
    });
  } catch (e) { next(e); }
}

module.exports = {
  getSchedules,
  getAttendance,
  submitAttendance,
  getClasses,
  getClassScores,
  recordScores,
  updateScore,
  getLeaveRequests,
  createLeaveRequest,
};
