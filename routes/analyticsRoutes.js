const express = require('express');
const { getMyAnalytics } = require('../controllers/analyticsController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/mine', protect, requireRole('creator', 'admin'), getMyAnalytics);

module.exports = router;
