const Subscription = require('../models/Subscription');
const User = require('../models/User');
const { calculateHealthScore } = require('./healthScore');
const { BILLING_CYCLES } = require('../config/constants');
const { sendBudgetAlert } = require('./emailService');

/**
 * Calculate next billing date from start date + billing cycle
 */
const getNextBillingDate = (startDate, billingCycle, fromDate = null) => {
  const base = fromDate ? new Date(fromDate) : new Date(startDate);
  const next = new Date(base);

  switch (billingCycle) {
    case 'Monthly':    next.setMonth(next.getMonth() + 1);        break;
    case 'Quarterly':  next.setMonth(next.getMonth() + 3);        break;
    case 'Half-Yearly':next.setMonth(next.getMonth() + 6);        break;
    case 'Yearly':     next.setFullYear(next.getFullYear() + 1);  break;
    default:           next.setMonth(next.getMonth() + 1);
  }
  return next;
};

/**
 * Normalize cost to monthly equivalent (for analytics)
 */
const toMonthlyCost = (cost, billingCycle) => {
  const divisors = { Monthly: 1, Quarterly: 3, 'Half-Yearly': 6, Yearly: 12 };
  return cost / (divisors[billingCycle] || 1);
};

/**
 * Calculate money saved from cancelled/paused subscriptions in the last 30 days
 */
const calculateMoneySaved = async (userId) => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  // Only count Cancelled as "saved" — Paused subs will resume and still cost money
  const cancelledSubs = await Subscription.find({
    userId,
    status: 'Cancelled',
    updatedAt: { $gte: thirtyDaysAgo }
  });

  let totalSaved = 0;
  cancelledSubs.forEach(sub => {
    totalSaved += toMonthlyCost(sub.cost, sub.billingCycle);
  });

  return totalSaved.toFixed(0);
};

/**
 * Check if a user's total monthly spend has crossed budget thresholds.
 * Now includes predictive checking for upcoming 7-day renewals.
 * Sends an alert email at 80% and again at 100%.
 * Fire-and-forget — never throws.
 */
const checkBudgetAndAlert = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.budgetLimit || !user.notificationsEnabled) return;

    const subs = await Subscription.find({ userId, status: 'Active' });
    const monthlySpent = subs.reduce((sum, s) => sum + toMonthlyCost(s.cost, s.billingCycle), 0);
    const pct = (monthlySpent / user.budgetLimit) * 100;

    // Predictive spend: Add costs of subscriptions renewing in next 7 days that aren't monthly cycle
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcomingCosts = subs
        .filter(s => s.nextBillingDate >= today && s.nextBillingDate <= nextWeek && s.billingCycle !== 'Monthly')
        .reduce((sum, s) => sum + parseFloat(s.cost), 0);
    
    const projectedSpend = monthlySpent + upcomingCosts;
    const projectedPct = (projectedSpend / user.budgetLimit) * 100;

    // Dedup: Check if budget notification was already created today
    const { createIfNotExists } = require('./notificationService');
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Alert at >= 80% (warn) or >= 100% (exceeded) on current spend
    if (pct >= 80) {
      const title = pct >= 100
        ? `🚨 Budget exceeded! You're at ${Math.round(pct)}%`
        : `⚠️ You've used ${Math.round(pct)}% of your budget`;

      const symbol = user.currency === 'USD' ? '$' : user.currency === 'EUR' ? '€' : user.currency === 'GBP' ? '£' : '₹';

      // In-app notification (deduplicated per day)
      await createIfNotExists({ userId, type: 'budget', title, message: `Spent ${symbol}${monthlySpent.toFixed(0)} of ${symbol}${user.budgetLimit} budget.` });

      // Email — only if no budget email was sent today
      const Notification = require('../models/Notification');
      const alreadySent = await Notification.findOne({
        userId, type: 'budget', emailSent: true, createdAt: { $gte: todayStart }
      });
      if (!alreadySent) {
        const sent = await sendBudgetAlert(user.email, {
          name: user.name, spent: monthlySpent.toFixed(2),
          limit: user.budgetLimit, currency: user.currency || 'INR',
        });
        if (sent) {
          await Notification.findOneAndUpdate(
            { userId, type: 'budget', createdAt: { $gte: todayStart } },
            { emailSent: true }
          );
        }
      }
    } 
    // Or alert if projected spend crosses 100%
    else if (projectedPct >= 100) {
      const symbol = user.currency === 'USD' ? '$' : user.currency === 'EUR' ? '€' : user.currency === 'GBP' ? '£' : '₹';
      await createIfNotExists({
        userId, type: 'budget',
        title: `📊 Projected to exceed budget this week`,
        message: `Current spend ${symbol}${monthlySpent.toFixed(0)} + upcoming renewals = ${symbol}${projectedSpend.toFixed(0)}, over your ${symbol}${user.budgetLimit} budget.`,
      });
    }
  } catch (err) {
    console.error('[BUDGET CHECK ERROR]', err.message);
  }
};

/**
 * Create a subscription for a user
 */
const createSubscription = async (userId, data) => {
  const user = await User.findById(userId);
  const currency = user ? user.currency : 'INR';
  
  const healthScore = calculateHealthScore(data.usageFrequency, data.cost, currency);
  const nextBillingDate = getNextBillingDate(data.startDate, data.billingCycle);

  const subscription = await Subscription.create({
    userId,
    serviceName:    data.serviceName,
    planName:       data.planName || 'Standard',
    category:       data.category,
    cost:           parseFloat(data.cost),
    billingCycle:   data.billingCycle || 'Monthly',
    startDate:      data.startDate,
    nextBillingDate,
    usageFrequency: parseInt(data.usageFrequency) || 50,
    reminderDays:   parseInt(data.reminderDays) || 3,
    healthScore,
    notes:          data.notes || null,
    planId:         data.planId || null,
  });

  // Check budget after adding (fire-and-forget)
  checkBudgetAndAlert(userId).catch(() => {});

  return subscription;
};

/**
 * Update a subscription — recalculates health score, fixes date comparison bug
 */
const updateSubscription = async (subscriptionId, userId, data) => {
  const existingSub = await Subscription.findOne({ _id: subscriptionId, userId });
  if (!existingSub) throw new Error('Subscription not found.');

  // FIX: compare dates properly using toDateString() not ISO string fragment
  const incomingStart  = new Date(data.startDate).toDateString();
  const existingStart  = new Date(existingSub.startDate).toDateString();
  const dateChanged    = incomingStart !== existingStart;
  const cycleChanged   = data.billingCycle !== existingSub.billingCycle;

  const nextBillingDate = (dateChanged || cycleChanged)
    ? getNextBillingDate(data.startDate, data.billingCycle)
    : existingSub.nextBillingDate;

  const user = await User.findById(userId);
  const currency = user ? user.currency : 'INR';
  const healthScore = calculateHealthScore(data.usageFrequency, data.cost, currency);

  const updated = await Subscription.findOneAndUpdate(
    { _id: subscriptionId, userId },
    {
      serviceName:    data.serviceName,
      planName:       data.planName,
      category:       data.category,
      cost:           parseFloat(data.cost),
      billingCycle:   data.billingCycle,
      startDate:      data.startDate,
      nextBillingDate,
      usageFrequency: parseInt(data.usageFrequency),
      reminderDays:   parseInt(data.reminderDays),
      healthScore,
      notes:          data.notes,
    },
    { new: true, runValidators: true }
  );

  return updated;
};

/**
 * Get all subscriptions for a user with aggregated stats
 * Also checks budget limit and returns a warning if exceeded
 */
const getUserSubscriptions = async (userId, filters = {}, userCurrency = 'INR') => {
  const query = { userId };
  if (filters.status   && filters.status   !== 'all') query.status   = filters.status;
  if (filters.category && filters.category !== 'all') query.category = filters.category;

  const subscriptions = await Subscription.find(query).sort({ nextBillingDate: 1 });

  let totalMonthlyCost = 0;
  let totalHealthScore = 0;
  const categories = new Set();

  subscriptions.forEach((sub) => {
    totalMonthlyCost += toMonthlyCost(parseFloat(sub.cost || 0), sub.billingCycle);
    totalHealthScore += parseInt(sub.healthScore || 0);
    if (sub.category) categories.add(sub.category);
  });

  const activeCount    = subscriptions.filter(s => s.status === 'Active').length;
  const avgHealthScore = subscriptions.length > 0
    ? Math.round(totalHealthScore / subscriptions.length)
    : 0;

  return {
    subscriptions,
    stats: {
      total:           subscriptions.length,
      activeCount,
      totalMonthlyCost: totalMonthlyCost.toFixed(2),
      totalCost:        totalMonthlyCost.toFixed(2),  // alias for templates
      categoriesCount:  categories.size,
      avgHealthScore,
    },
  };
};

/**
 * Log usage for a subscription ("Used Today" button)
 * Caps to one health boost per calendar day per subscription
 */
const logUsage = async (subscriptionId, userId, note = null) => {
  const subscription = await Subscription.findOne({ _id: subscriptionId, userId });
  if (!subscription) throw new Error('Subscription not found.');

  // Daily cap: only boost if the last log wasn't today
  const today     = new Date().toDateString();
  const lastLog   = subscription.usageLog.length
    ? new Date(subscription.usageLog[subscription.usageLog.length - 1].loggedAt).toDateString()
    : null;

  subscription.usageLog.push({ note });

  if (lastLog !== today) {
    // Only boost once per day
    subscription.usageFrequency = Math.min(100, (subscription.usageFrequency || 50) + 5);
    
    const user = await User.findById(userId);
    const currency = user ? user.currency : 'INR';
    subscription.healthScore = calculateHealthScore(subscription.usageFrequency, subscription.cost, currency);
  }

  await subscription.save();
  return subscription;
};

module.exports = {
  createSubscription,
  updateSubscription,
  getUserSubscriptions,
  getNextBillingDate,
  toMonthlyCost,
  logUsage,
  checkBudgetAndAlert,
  calculateMoneySaved,
};
