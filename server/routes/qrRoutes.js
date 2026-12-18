const express = require('express');
const { generateParkingQr, verifyQrCode, processQrAction } = require('../controllers/qrController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/generate/:parkingId', protect, authorize('partner', 'admin'), generateParkingQr);
router.get('/verify/:code', optionalAuth, verifyQrCode);
router.post('/verify', optionalAuth, verifyQrCode);
router.post('/action', optionalAuth, processQrAction);

module.exports = router;
