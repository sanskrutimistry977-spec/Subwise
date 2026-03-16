const Subscription = require('../models/Subscription');
const { toMonthlyCost } = require('../services/subscriptionService');

// ─── ANALYTICS PAGE ───────────────────────────────────────────────────────────

const getAnalyticsPage = async (req, res, next) => {
  try {
    const subscriptions = await Subscription.find({ userId: req.user._id });

    // Category breakdown
    const categoryMap = {};
    subscriptions.forEach((sub) => {
      const cat = sub.category || 'Other';
      if (!categoryMap[cat]) categoryMap[cat] = { count: 0, totalCost: 0 };
      categoryMap[cat].count++;
      categoryMap[cat].totalCost += toMonthlyCost(sub.cost, sub.billingCycle);
    });

    const categoryBreakdown = Object.entries(categoryMap).map(([name, data]) => ({
      name,
      count: data.count,
      totalCost: data.totalCost.toFixed(2)
    }));

    // Monthly spending total
    const monthlyTotal = subscriptions
      .filter((s) => s.status === 'Active')
      .reduce((sum, sub) => sum + toMonthlyCost(sub.cost, sub.billingCycle), 0);

    // Yearly projection
    const yearlyTotal = monthlyTotal * 12;

    // Health score distribution
    const healthDistribution = {
      excellent: subscriptions.filter((s) => s.healthScore >= 80).length,
      good: subscriptions.filter((s) => s.healthScore >= 60 && s.healthScore < 80).length,
      fair: subscriptions.filter((s) => s.healthScore >= 40 && s.healthScore < 60).length,
      poor: subscriptions.filter((s) => s.healthScore < 40).length
    };

    // Top costing subscriptions
    const topCostSubs = [...subscriptions]
      .sort((a, b) => toMonthlyCost(b.cost, b.billingCycle) - toMonthlyCost(a.cost, a.billingCycle))
      .slice(0, 5);

    res.render('user/analytics', {
      title: 'Analytics',
      layout: 'layouts/main',
      analytics: {
        monthlyTotal: monthlyTotal.toFixed(2),
        yearlyTotal: yearlyTotal.toFixed(2),
        totalSubs: subscriptions.length,
        categoryBreakdown,
        healthDistribution,
        topCostSubs
      },
      active: 'analytics'
    });
  } catch (err) {
    next(err);
  }
};

// ─── API: Analytics JSON (for Chart.js) ──────────────────────────────────────

const getAnalyticsData = async (req, res, next) => {
  try {
    const subscriptions = await Subscription.find({ userId: req.user._id });

    const categoryMap = {};
    subscriptions.forEach((sub) => {
      const cat = sub.category || 'Other';
      if (!categoryMap[cat]) categoryMap[cat] = 0;
      categoryMap[cat] += toMonthlyCost(sub.cost, sub.billingCycle);
    });

    res.json({
      success: true,
      data: {
        categories: Object.keys(categoryMap),
        costs: Object.values(categoryMap).map((v) => v.toFixed(2)),
        healthDistribution: {
          excellent: subscriptions.filter(s => s.healthScore >= 80).length,
          good: subscriptions.filter(s => s.healthScore >= 60 && s.healthScore < 80).length,
          fair: subscriptions.filter(s => s.healthScore >= 40 && s.healthScore < 60).length,
          poor: subscriptions.filter(s => s.healthScore < 40).length
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAnalyticsPage, getAnalyticsData };
