const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const salesController = require('../controllers/sales.controller');

const router = express.Router();

// Strictly SALES only
router.use(authenticate, authorize('SALES'));

// UC 4.2.6: Real-time duplicate phone check (MUST be before /leads/:id)
router.get('/leads/check-phone', salesController.checkPhone);

// UC 4.2.6: Leads CRUD & Kanban status transitions
router.get('/leads', salesController.listLeads);
router.post('/leads', salesController.createLead);
router.get('/leads/:id', salesController.getLeadDetail);
router.put('/leads/:id', salesController.updateLead);
router.patch('/leads/:id/status', salesController.updateLeadStatus);

// UC 4.2.7: Interactions & follow-up reminders
router.post('/leads/:id/interactions', salesController.addInteraction);

// UC 4.2.8: Courses catalog & convert Lead -> Student + Invoice
router.get('/courses', salesController.getCourses);
router.post('/leads/:id/register', salesController.registerCourse);

// UC 4.2.9: Personal KPI & commission tracking
router.get('/kpi', salesController.getMyKpi);

module.exports = router;
