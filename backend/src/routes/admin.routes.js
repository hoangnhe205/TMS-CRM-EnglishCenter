const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const adminUsersController = require('../controllers/adminUsers.controller');
const adminSettingsController = require('../controllers/adminSettings.controller');
const adminAuditController = require('../controllers/adminAudit.controller');

const router = express.Router();

// Strictly ADMIN only
router.use(authenticate, authorize('ADMIN'));

// UC 4.2.1: Users management & Lock/Unlock
router.get('/users', adminUsersController.listUsers);
router.post('/users', adminUsersController.createUser);
router.put('/users/:id', adminUsersController.updateUser);
router.patch('/users/:id/status', adminUsersController.updateStatus);

// UC 4.2.2: System settings
router.get('/settings', adminSettingsController.listSettings);
router.post('/settings', adminSettingsController.createSetting);
router.put('/settings/:key', adminSettingsController.updateSetting);

// UC 4.2.4: Audit Logs
router.get('/audit-logs', adminAuditController.listAuditLogs);

module.exports = router;
