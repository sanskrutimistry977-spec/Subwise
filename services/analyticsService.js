const Subscription = require('../models/Subscription');
const { toMonthlyCost } = require('./subscriptionService');

/**
 * analyticsService — Logic for dashboard insights and trends
 */

const getDashboardAnalytics = async (user, subs, stats) => {
  const userId = user._id;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1. Upcoming renewals (next 7 days)
  const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcoming = subs.filter(
    (s) => s.status === 'Active' && s.nextBillingDate >= today && s.nextBillingDate <= in7Days
  );

  // 2. Budget status
  const budgetLimit = user.budgetLimit || null;
  const monthlySpent = parseFloat(stats.totalCost);
  let budgetPct = null;
  let budgetStatus = null; 
  if (budgetLimit) {
    budgetPct = Math.min(Math.round((monthlySpent / budgetLimit) * 100), 999);
    budgetStatus = budgetPct >= 100 ? 'exceeded' : budgetPct >= 80 ? 'warning' : 'ok';
  }

  // 3. 6-month spending trend
  const trendMonths = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    trendMonths.push({
      label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
      year: d.getFullYear(),
      month: d.getMonth(),
      total: 0,
    });
  }

  const allSubs = await Subscription.find({ userId });
  allSubs.forEach((sub) => {
    if (sub.status === 'Expired') return;
    
    const monthlyCost = toMonthlyCost(sub.cost, sub.billingCycle);
    const subStart = new Date(sub.startDate);

    trendMonths.forEach((m) => {
      const mEnd = new Date(m.year, m.month + 1, 0);
      if (subStart <= mEnd) {
        m.total += monthlyCost;
      }
    });
  });

  const trendData = {
    labels: trendMonths.map((m) => m.label),
    values: trendMonths.map((m) => parseFloat(m.total.toFixed(2))),
  };

  return {
    upcoming,
    budgetLimit,
    monthlySpent,
    budgetPct,
    budgetStatus,
    trendData
  };
};

module.exports = {
  getDashboardAnalytics,
};
