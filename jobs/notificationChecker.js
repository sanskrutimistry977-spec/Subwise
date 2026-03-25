const cron = require('node-cron');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const { createIfNotExists } = require('../services/notificationService');
const { toMonthlyCost } = require('../services/subscriptionService');
const { sendBudgetAlert, sendInactivityAlert } = require('../services/emailService');

/**
 * notificationChecker — runs at 9:00 AM IST every day
 *
 * Creates in-app notifications for:
 *  1. Budget alerts — when user is at 80%+ or over budget
 *  2. Inactivity alerts — when a subscription hasn't been used in 14+ days
 *
 * Uses createIfNotExists to avoid daily spam.
 */
cron.schedule('0 9 * * *', async () => {
  console.log('[CRON] Running notification checker...');
  try {
    const users = await User.find({}).lean();
    let budgetAlerts = 0;
    let inactivityAlerts = 0;

    for (const user of users) {
      const subs = await Subscription.find({ userId: user._id, status: 'Active' });

      // ─── 1. Budget Notifications ───────────────────────────────────────
      if (user.budgetLimit) {
        const monthlySpent = subs.reduce((sum, s) => sum + toMonthlyCost(s.cost, s.billingCycle), 0);
        const pct = Math.round((monthlySpent / user.budgetLimit) * 100);

        if (pct >= 100) {
          const created = await createIfNotExists({
            userId: user._id,
            type: 'budget',
            title: `🚨 Budget exceeded! You're at ${pct}%`,
            message: `You've spent ₹${monthlySpent.toFixed(0)} which is over your ₹${user.budgetLimit} monthly budget. Consider pausing low-value subscriptions.`,
          });
          if (created && user.notificationsEnabled) {
            await sendBudgetAlert(user.email, { name: user.name, spent: monthlySpent, limit: user.budgetLimit });
          }
          budgetAlerts++;
        } else if (pct >= 80) {
          const created = await createIfNotExists({
            userId: user._id,
            type: 'budget',
            title: `⚠️ You've used ${pct}% of your budget`,
            message: `You've spent ₹${monthlySpent.toFixed(0)} of your ₹${user.budgetLimit} budget. Only ₹${(user.budgetLimit - monthlySpent).toFixed(0)} remaining this month.`,
          });
          if (created && user.notificationsEnabled) {
            await sendBudgetAlert(user.email, { name: user.name, spent: monthlySpent, limit: user.budgetLimit });
          }
          budgetAlerts++;
        }
      }

      // ─── 2. Inactivity Notifications ──────────────────────────────────
      const now = new Date();
      for (const sub of subs) {
        if (!sub.usageLog || sub.usageLog.length === 0) continue;

        const lastLog = sub.usageLog[sub.usageLog.length - 1];
        const daysSince = Math.floor((now - new Date(lastLog.loggedAt)) / (1000 * 60 * 60 * 24));

        // Notify at exactly 14 days and 30 days inactive
        if (daysSince === 14 || daysSince === 30) {
          const urgency = daysSince >= 30 ? '🔴' : '🟡';
          const created = await createIfNotExists({
            userId: user._id,
            type: 'inactivity',
            title: `${urgency} ${sub.serviceName} unused for ${daysSince} days`,
            message: `You haven't logged any usage of ${sub.serviceName} in ${daysSince} days. Is it still worth ₹${toMonthlyCost(sub.cost, sub.billingCycle).toFixed(0)}/month? Consider pausing or cancelling.`,
            linkedId: sub._id,
          });
          if (created && user.notificationsEnabled) {
            await sendInactivityAlert(user.email, { 
              name: user.name, 
              serviceName: sub.serviceName, 
              cost: sub.cost, 
              billingCycle: sub.billingCycle,
              daysSince 
            });
          }
          inactivityAlerts++;
        }
      }
    }

    console.log(`[CRON] Notification check done. Budget: ${budgetAlerts}, Inactivity: ${inactivityAlerts}`);
  } catch (err) {
    console.error('[CRON] Notification checker failed:', err.message);
  }
}, { timezone: 'Asia/Kolkata' });

module.exports = {};
