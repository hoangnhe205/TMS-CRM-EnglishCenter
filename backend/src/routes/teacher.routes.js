const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const teacherController = require('../controllers/teacher.controller');

const router = express.Router();

// Strictly TEACHER only
router.use(authenticate, authorize('TEACHER'));

// UC 4.2.14: Weekly teaching schedule
router.get('/schedules', teacherController.getSchedules);

// UC 4.2.15: Attendance (auto updates Schedule.Status = DONE)
router.get('/schedules/:scheduleId/attendance', teacherController.getAttendance);
router.post('/schedules/:scheduleId/attendance', teacherController.submitAttendance);

// UC 4.2.16: Scores & teacher feedback
router.get('/classes', teacherController.getClasses);
router.get('/classes/:classId/scores', teacherController.getClassScores);
router.post('/classes/:classId/scores', teacherController.recordScores);
router.put('/scores/:scoreId', teacherController.updateScore);

// UC 4.2.17: Leave / makeup / substitute requests
router.get('/leave-requests', teacherController.getLeaveRequests);
router.post('/leave-requests', teacherController.createLeaveRequest);

module.exports = router;
