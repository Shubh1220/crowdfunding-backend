const Project = require('../models/Project');
const Donation = require('../models/Donation');

// GET /api/projects/recommended
// Real content-based recommendations:
//  - Logged-in users with donation history: look at which categories they've
//    actually funded, weight by frequency, and surface more active projects
//    in those categories (excluding ones they've already backed).
//  - Anonymous users / users with no donation history: fall back to the
//    platform's current trending projects (by backer count).
// No external AI/LLM call is involved — this is a straightforward, honest
// content-based filter over real usage data, which is what a "simple
// version" AI recommender means in practice.
const getRecommended = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 6, 20);

    if (!req.user) {
      const trending = await Project.find({ status: 'active' })
        .populate('creator', 'name profileImage')
        .sort({ backersCount: -1 })
        .limit(limit);
      return res.json({
        projects: trending,
        basis: 'trending',
        reason: 'Popular projects on the platform right now',
      });
    }

    const myDonations = await Donation.find({ user: req.user._id, paymentStatus: 'paid' })
      .populate('project', 'category');
    const backedProjectIds = [...new Set(myDonations.map((d) => String(d.project?._id || d.project)))];

    if (myDonations.length === 0) {
      const trending = await Project.find({ status: 'active' })
        .populate('creator', 'name profileImage')
        .sort({ backersCount: -1 })
        .limit(limit);
      return res.json({
        projects: trending,
        basis: 'trending',
        reason: 'Popular projects on the platform right now',
      });
    }

    // Count how many times the user has backed each category — this is
    // their real, observed preference signal.
    const categoryCounts = {};
    myDonations.forEach((d) => {
      const cat = d.project?.category;
      if (cat) categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
    const topCategories = Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat]) => cat);

    let recommended = await Project.find({
      status: 'active',
      category: { $in: topCategories },
      _id: { $nin: backedProjectIds },
    })
      .populate('creator', 'name profileImage')
      .sort({ backersCount: -1 })
      .limit(limit);

    // Not enough category matches (small demo dataset, or a niche
    // category) — fill the rest with general trending projects.
    if (recommended.length < limit) {
      const excludeIds = [...backedProjectIds, ...recommended.map((p) => String(p._id))];
      const fillers = await Project.find({
        status: 'active',
        _id: { $nin: excludeIds },
      })
        .populate('creator', 'name profileImage')
        .sort({ backersCount: -1 })
        .limit(limit - recommended.length);
      recommended = [...recommended, ...fillers];
    }

    res.json({
      projects: recommended,
      basis: 'category-match',
      topCategories,
      reason: topCategories.length
        ? `Because you've backed ${topCategories.slice(0, 2).join(' & ')} projects`
        : 'Popular projects on the platform right now',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getRecommended };
