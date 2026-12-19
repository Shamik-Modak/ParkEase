const express = require('express');
const { startSession, endSession, extendSession, getMySessions } = require('../controllers/sessionController');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/my', optionalAuth, getMySessions);
router.post('/start', optionalAuth, startSession);
router.patch('/:id/extend', optionalAuth, extendSession);
router.post('/:id/end', optionalAuth, endSession);

module.exports = router;
