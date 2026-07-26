const crypto = require('crypto');
const mongoose = require('mongoose');
const razorpay = require('../config/razorpay');
const Donation = require('../models/Donation');
const Project = require('../models/Project');

// After raisedAmount changes, mark any newly-reached milestones as done.
// (Actual payout to the creator's bank account happens outside this app,
// e.g. via a manual admin action or a payout API — here we just record
// that a milestone's funding threshold has been reached.)
const applyMilestoneReleases = (project) => {
  const percentFunded = Math.min(100, Math.round((project.raisedAmount / project.goalAmount) * 100));
  project.milestones.forEach((m) => {
    if (!m.done && percentFunded >= m.percentage) {
      m.done = true;
      m.releasedAt = new Date();
    }
  });
  if (percentFunded >= 100) project.status = 'funded';
};

// POST /api/donations/order  { projectId, amount, rewardId? }
// Creates a Razorpay order for the frontend checkout widget to open.
const createOrder = async (req, res, next) => {
  try {
    if (!razorpay) {
      return res.status(503).json({ message: 'Payments are not configured yet — add RAZORPAY keys to .env' });
    }

    const { projectId, amount, rewardId } = req.body;
    if (!projectId || !amount || amount < 1) {
      return res.status(400).json({ message: 'projectId and a valid amount are required' });
    }

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    let order;
    try {
      order = await razorpay.orders.create({
        amount: Math.round(amount * 100), // paise
        currency: 'INR',
        // Razorpay caps `receipt` at 40 characters. A full Mongo ObjectId (24
        // chars) plus a prefix and timestamp overflows that, so use a
        // base36 timestamp and the last 10 chars of the project id instead
        // — still unique enough to trace back to a project/time, well under
        // the limit.
        receipt: `p${String(projectId).slice(-10)}_${Date.now().toString(36)}`,
      });
    } catch (rzpErr) {
      // The Razorpay SDK throws its own error shape (not a plain Error),
      // usually { statusCode, error: { description, code, ... } }.
      // Extract the real reason so the person sees something actionable
      // instead of a generic "Server error".
      const description = rzpErr?.error?.description || rzpErr?.description || rzpErr?.message;
      console.error('Razorpay order creation failed:', JSON.stringify(rzpErr, null, 2));
      const err = new Error(description ? `Razorpay error: ${description}` : 'Could not create payment order');
      err.statusCode = rzpErr?.statusCode && rzpErr.statusCode < 500 ? rzpErr.statusCode : 502;
      return next(err);
    }

    // A rewardId only makes sense if it's a real MongoDB id pointing at one
    // of this project's reward sub-documents. Silently ignore anything else
    // (e.g. a demo/placeholder id from the frontend's fallback reward tiers)
    // rather than letting an invalid value crash the save.
    const validRewardId =
      rewardId && mongoose.isValidObjectId(rewardId) && project.rewards.id(rewardId) ? rewardId : null;

    const donation = await Donation.create({
      user: req.user._id,
      project: projectId,
      amount,
      rewardId: validRewardId,
      razorpayOrderId: order.id,
      paymentStatus: 'created',
    });

    res.status(201).json({ order, donationId: donation._id, key: process.env.RAZORPAY_KEY_ID });
  } catch (err) {
    next(err);
  }
};

// POST /api/donations/verify
// { donationId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
const verifyPayment = async (req, res, next) => {
  try {
    const { donationId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const donation = await Donation.findById(donationId);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      donation.paymentStatus = 'failed';
      await donation.save();
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    donation.razorpayPaymentId = razorpay_payment_id;
    donation.razorpaySignature = razorpay_signature;
    donation.paymentStatus = 'paid';
    await donation.save();

    const project = await Project.findById(donation.project);
    project.raisedAmount += donation.amount;
    project.backersCount += 1;

    if (donation.rewardId) {
      const reward = project.rewards.id(donation.rewardId);
      if (reward) reward.claimedCount += 1;
    }

    applyMilestoneReleases(project);
    await project.save();

    res.json({ message: 'Payment verified', donation, project });
  } catch (err) {
    next(err);
  }
};

// GET /api/donations/mine  (backer's own contribution history)
const getMyDonations = async (req, res, next) => {
  try {
    const donations = await Donation.find({ user: req.user._id, paymentStatus: 'paid' })
      .populate('project', 'title emoji image goalAmount raisedAmount')
      .sort({ createdAt: -1 });
    res.json({ donations });
  } catch (err) {
    next(err);
  }
};

// GET /api/donations/project/:projectId  (creator: see backers of a project)
const getProjectDonations = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (String(project.creator) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to view this data' });
    }

    const donations = await Donation.find({ project: req.params.projectId, paymentStatus: 'paid' })
      .populate('user', 'name profileImage')
      .sort({ createdAt: -1 });

    res.json({ donations });
  } catch (err) {
    next(err);
  }
};

module.exports = { createOrder, verifyPayment, getMyDonations, getProjectDonations };
