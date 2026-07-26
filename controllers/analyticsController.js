const mongoose = require('mongoose');
const Project = require('../models/Project');
const Donation = require('../models/Donation');

// GET /api/analytics/mine
// Real aggregate stats across all of the logged-in creator's projects —
// no mock/demo numbers, everything here is computed from actual documents.
const getMyAnalytics = async (req, res, next) => {
  try {
    const creatorId = req.user._id;
    const myProjects = await Project.find({ creator: creatorId }).select(
      '_id title goalAmount raisedAmount backersCount views createdAt'
    );
    const projectIds = myProjects.map((p) => p._id);

    if (projectIds.length === 0) {
      return res.json({
        totals: { raised: 0, backers: 0, views: 0, conversionRate: 0, projectCount: 0 },
        dailyDonations: [],
        monthlyFunding: [],
        projects: [],
      });
    }

    const totalRaised = myProjects.reduce((sum, p) => sum + (p.raisedAmount || 0), 0);
    const totalBackers = myProjects.reduce((sum, p) => sum + (p.backersCount || 0), 0);
    const totalViews = myProjects.reduce((sum, p) => sum + (p.views || 0), 0);
    const conversionRate = totalViews > 0 ? Math.round((totalBackers / totalViews) * 1000) / 10 : 0;

    // Daily donations for the last 14 days
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const dailyAgg = await Donation.aggregate([
      {
        $match: {
          project: { $in: projectIds },
          paymentStatus: 'paid',
          createdAt: { $gte: fourteenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Fill in every day in the range, even ones with zero donations, so the
    // chart doesn't have gaps.
    const dailyMap = new Map(dailyAgg.map((d) => [d._id, { amount: d.amount, count: d.count }]));
    const dailyDonations = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      dailyDonations.push({ date: key, amount: entry?.amount || 0, count: entry?.count || 0 });
    }

    // Monthly funding for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyAgg = await Donation.aggregate([
      {
        $match: {
          project: { $in: projectIds },
          paymentStatus: 'paid',
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          amount: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthlyMap = new Map(monthlyAgg.map((m) => [m._id, m.amount]));
    const monthlyFunding = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(sixMonthsAgo);
      d.setMonth(d.getMonth() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyFunding.push({ month: monthNames[d.getMonth()], amount: monthlyMap.get(key) || 0 });
    }

    res.json({
      totals: {
        raised: totalRaised,
        backers: totalBackers,
        views: totalViews,
        conversionRate,
        projectCount: myProjects.length,
      },
      dailyDonations,
      monthlyFunding,
      projects: myProjects.map((p) => ({
        id: p._id,
        title: p.title,
        goal: p.goalAmount,
        raised: p.raisedAmount,
        backers: p.backersCount,
        views: p.views || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyAnalytics };
