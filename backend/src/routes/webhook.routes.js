const express = require('express');
const portalController = require('../controllers/portal.controller');

const router = express.Router();

// HMAC-SHA256 verified mock webhook endpoint (VietQR / VNPay / MoMo)
router.post('/webhook', portalController.paymentWebhook);

module.exports = router;
