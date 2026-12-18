const express = require('express');
const { register, login, getMe, updatePreferences, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.patch('/preferences', protect, updatePreferences);
router.post('/logout', logout);

module.exports = router;
