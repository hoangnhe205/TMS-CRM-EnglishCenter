const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/login', authController.login);
router.get('/me', authenticate, authController.me);
router.post('/change-password', authenticate, authController.changePassword);

// Dev-only Quick Switch Role endpoints (strictly blocked outside NODE_ENV=development)
router.get('/dev/roles', authController.getDevRoles);
router.post('/dev/switch-role', authController.switchRoleDev);

module.exports = router;
