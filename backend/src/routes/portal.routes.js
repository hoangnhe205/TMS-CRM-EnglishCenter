const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const portalController = require('../controllers/portal.controller');

const router = express.Router();

// Strictly STUDENT & PARENT only
router.use(authenticate, authorize('STUDENT', 'PARENT'));

router.get('/children', portalController.getChildren);
router.get('/schedules', portalController.getSchedules);
router.get('/academics', portalController.getAcademics);
router.get('/invoices', portalController.getInvoices);
router.post('/payments/initiate', portalController.initiatePayment);
router.get('/requests', portalController.getRequests);
router.post('/requests', portalController.createRequest);

module.exports = router;
