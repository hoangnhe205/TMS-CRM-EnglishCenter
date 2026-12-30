const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const accountantController = require('../controllers/accountant.controller');

const router = express.Router();

// Strictly ACCOUNTANT only
router.use(authenticate, authorize('ACCOUNTANT'));

// UC 4.2.18: Invoices & Payment Confirmation
router.get('/invoices', accountantController.listInvoices);
router.post('/invoices/:invoiceId/payments', accountantController.confirmPayment);

// UC 4.2.19: Refund Requests
router.get('/refunds/preview', accountantController.previewRefund);
router.get('/refunds', accountantController.listRefunds);
router.post('/refunds', accountantController.createRefund);
router.patch('/refunds/:id/process', accountantController.processRefund);

// UC 4.2.20: Teaching Payroll (snapshot AppliedHourlyRate)
router.get('/payroll', accountantController.getPayroll);
router.post('/payroll/generate', accountantController.generatePayroll);
router.get('/payroll/:id/payslip', accountantController.getPayslip);
router.patch('/payroll/:id/adjust', accountantController.adjustPayroll);
router.patch('/payroll/:id/submit', accountantController.submitPayroll);
router.patch('/payroll/:id/mark-paid', accountantController.markPayrollPaid);

// UC 4.2.21: Sales Commissions (anti-duplicate CommissionID lock)
router.get('/commissions', accountantController.getCommissions);
router.post('/commissions/generate', accountantController.generateCommissions);
router.patch('/commissions/:id/adjust', accountantController.adjustCommission);
router.patch('/commissions/:id/submit', accountantController.submitCommission);
router.patch('/commissions/:id/mark-paid', accountantController.markCommissionPaid);

module.exports = router;
