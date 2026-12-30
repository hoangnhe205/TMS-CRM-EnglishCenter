const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const directorController = require('../controllers/director.controller');

const router = express.Router();

// Strictly DIRECTOR only (ADMIN cannot approve payroll/commissions)
router.use(authenticate, authorize('DIRECTOR'));

// UC 4.2.3: Executive Dashboard
router.get('/dashboard', directorController.getDashboard);

// UC 4.2.5: Approve / Reject Payroll & Commissions + Electronic Payslip
router.get('/approvals', directorController.getApprovals);
router.patch('/payrolls/:id/review', directorController.reviewPayroll);
router.get('/payrolls/:id/payslip', directorController.getPayslip);
router.patch('/commissions/:id/review', directorController.reviewCommission);

module.exports = router;
