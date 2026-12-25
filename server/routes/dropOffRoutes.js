const express = require('express');
const {
  getVerifiedDropOffs,
  recommendDropOff,
  getAllDropOffsAdmin,
  createDropOff,
  updateDropOff,
  updateDropOffStatus,
  verifyDropOff,
  deleteDropOff,
} = require('../controllers/dropOffController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public routes — only verified, approved, legally permitted drop-off points
router.get('/', getVerifiedDropOffs);
router.get('/recommend', recommendDropOff);

// Admin-only routes
router.get('/admin/all', protect, authorize('admin'), getAllDropOffsAdmin);
router.post('/', protect, authorize('admin'), createDropOff);
router.put('/:id', protect, authorize('admin'), updateDropOff);
router.patch('/:id/status', protect, authorize('admin'), updateDropOffStatus);
router.patch('/:id/verify', protect, authorize('admin'), verifyDropOff);
router.delete('/:id', protect, authorize('admin'), deleteDropOff);

module.exports = router;
