const express = require('express');
const { createReport, getReports, updateReportStatus } = require('../controllers/reportController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', optionalAuth, createReport);
router.get('/', protect, authorize('admin', 'partner'), getReports);
router.patch('/:id/status', protect, authorize('admin'), updateReportStatus);

module.exports = router;
