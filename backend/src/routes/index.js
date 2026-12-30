const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const adminRoutes = require('./admin.routes');
const directorRoutes = require('./director.routes');
const salesRoutes = require('./sales.routes');
const academicRoutes = require('./academic.routes');
const teacherRoutes = require('./teacher.routes');
const accountantRoutes = require('./accountant.routes');
const portalRoutes = require('./portal.routes');
const webhookRoutes = require('./webhook.routes');
const notificationRoutes = require('./notification.routes');

const router = express.Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/director', directorRoutes);
router.use('/sales', salesRoutes);
router.use('/academic', academicRoutes);
router.use('/teacher', teacherRoutes);
router.use('/accountant', accountantRoutes);
router.use('/portal', portalRoutes);
router.use('/payments', webhookRoutes);
router.use('/notifications', notificationRoutes);

module.exports = router;
