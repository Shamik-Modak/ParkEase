const express = require('express');
const {
  getApprovedParkings,
  getParkingById,
  getAvailability,
  getPartnerParkings,
  createParking,
  updateParking,
  updateAvailability,
  deleteParking,
} = require('../controllers/parkingController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

const router = express.Router();

// Partner assigned locations (must come before /:id)
router.get('/partner/mine', protect, authorize('partner', 'admin'), getPartnerParkings);

// Public discovery routes
router.get('/', getApprovedParkings);
router.get('/:id/availability', getAvailability);
router.get('/:id', optionalAuth, getParkingById);

// Protected management routes
router.post('/', protect, authorize('admin', 'partner'), createParking);
router.put('/:id', protect, authorize('admin', 'partner'), updateParking);
router.patch('/:id/availability', protect, authorize('admin', 'partner'), updateAvailability);
router.delete('/:id', protect, authorize('admin'), deleteParking);

module.exports = router;
