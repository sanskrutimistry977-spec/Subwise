// controllers/insightsController.js
const Subscription = require('../models/Subscription');
const { toMonthlyCost } = require('../services/subscriptionService');

/**
 * Calculate total money saved by user in last 30 days by canceling/pausing subscriptions
 * @param {string} userId
 * @returns {Promise<string>} totalSaved
 */
const calculateMoneySaved = async (userId) => {
  const since = new Date();
  since.setMonth(since.getMonth() - 1);
  const cancelledSubs = await Subscription.find({
    userId,
    status: { $in: ['Cancelled', 'Paused'] },
    updatedAt: { $gte: since }
  });
  let totalSaved = 0;
  cancelledSubs.forEach(sub => {
    const monthlyCost = toMonthlyCost(sub.cost, sub.billingCycle);
    totalSaved += monthlyCost;
  });
  return totalSaved.toFixed(0);
};

module.exports = { calculateMoneySaved };
