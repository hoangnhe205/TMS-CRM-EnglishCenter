const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const academicController = require('../controllers/academic.controller');

const router = express.Router();

// Strictly ACADEMIC only
router.use(authenticate, authorize('ACADEMIC'));

// UC 4.2.10: Courses & Rooms
router.get('/courses', academicController.getCourses);
router.post('/courses', academicController.createCourse);
router.put('/courses/:id', academicController.updateCourse);

router.get('/rooms', academicController.getRooms);
router.post('/rooms', academicController.createRoom);
router.put('/rooms/:id', academicController.updateRoom);

router.get('/teachers', academicController.getTeachers);

// UC 4.2.11: Classes & Schedules (conflict-free hard rule)
router.get('/classes', academicController.getClasses);
router.post('/classes', academicController.createClass);
router.put('/classes/:id', academicController.updateClass);

router.get('/schedules', academicController.getSchedules);
router.post('/schedules/check-conflict', academicController.checkConflict);
router.post('/schedules', academicController.createSchedule);
router.put('/schedules/:id', academicController.updateSchedule);

// UC 4.2.12: Student Allocation & Tuition/Capacity Check
router.get('/classes/:classId/roster', academicController.getClassRoster);
router.post('/classes/:classId/enrollments', academicController.enrollStudent);
router.patch('/enrollments/:id/status', academicController.updateEnrollmentStatus);

// UC 4.2.13: Approvals
router.get('/requests', academicController.getRequests);
router.patch('/student-requests/:id/review', academicController.reviewStudentRequest);
router.patch('/teacher-leave-requests/:id/review', academicController.reviewTeacherLeaveRequest);

module.exports = router;
