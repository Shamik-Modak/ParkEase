const express = require('express');
const {
  getAdminOverview,
  getAllLocationsAdmin,
  getPartners,
  getAnalytics,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/overview', getAdminOverview);
router.get('/locations', getAllLocationsAdmin);
router.get('/partners', getPartners);
router.get('/analytics', getAnalytics);

module.exports = router;
