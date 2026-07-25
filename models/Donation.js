const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    amount: { type: Number, required: true, min: 1 },
    rewardId: { type: mongoose.Schema.Types.ObjectId, default: null }, // sub-doc id from project.rewards

    // Razorpay payment tracking
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    paymentStatus: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },

    message: { type: String, default: '' },
    anonymous: { type: Boolean, default: false },
  },
  { timestamps: true }
);

donationSchema.index({ project: 1, createdAt: -1 });
donationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Donation', donationSchema);
