const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    percentage: { type: Number, required: true, min: 1, max: 100 }, // % of goal that triggers release
    description: { type: String, default: '' },
    done: { type: Boolean, default: false },
    releasedAt: { type: Date },
  },
  { _id: true }
);

const rewardSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
    description: { type: String, default: '' },
    backerLimit: { type: Number, default: null }, // null = unlimited
    claimedCount: { type: Number, default: 0 },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ['Tech', 'Art', 'Music', 'Film', 'Games', 'Food', 'Fashion', 'Science', 'Social'],
    },
    tags: [{ type: String, trim: true }],
    image: { type: String, default: '' }, // Cloudinary URL
    emoji: { type: String, default: '🚀' },

    goalAmount: { type: Number, required: true, min: 1 },
    raisedAmount: { type: Number, default: 0 },
    backersCount: { type: Number, default: 0 },

    deadline: { type: Date, required: true },
    status: { type: String, enum: ['active', 'funded', 'expired', 'cancelled'], default: 'active' },

    milestones: [milestoneSchema],
    rewards: [rewardSchema],

    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatesCount: { type: Number, default: 0 },
    featured: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Virtual: funding percentage (capped at 100 for display)
projectSchema.virtual('percentFunded').get(function () {
  if (!this.goalAmount) return 0;
  return Math.min(100, Math.round((this.raisedAmount / this.goalAmount) * 100));
});

// Virtual: days left until deadline
projectSchema.virtual('daysLeft').get(function () {
  const diff = new Date(this.deadline) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
});

projectSchema.set('toJSON', { virtuals: true });
projectSchema.set('toObject', { virtuals: true });

projectSchema.index({ title: 'text', description: 'text', tags: 1 });

module.exports = mongoose.model('Project', projectSchema);
