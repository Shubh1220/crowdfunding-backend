const express = require('express');
const {
  createOrder,
  verifyPayment,
  getMyDonations,
  getProjectDonations,
} = require('../controllers/donationController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/order', protect, createOrder);
router.post('/verify', protect, verifyPayment);
router.get('/mine', protect, getMyDonations);
router.get('/project/:projectId', protect, getProjectDonations);

module.exports = router;
