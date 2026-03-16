const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const { sendRenewalReminder } = require('../services/emailService');

/**
 * renewalChecker — runs every day at 8:00 AM IST
 *
 * Sends renewal reminders at:
 *   1. User's custom reminderDays setting (e.g. 3 days before)
 *   2. Always at 1 day before (final reminder) — if not already sent via above
 *
 * Only sends to users with notificationsEnabled = true.
 */
cron.schedule('0 8 * * *', async () => {
  console.log('[CRON] Running renewal reminder check...');
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const subscriptions = await Subscription.find({ status: 'Active' })
      .populate('userId', 'name email reminderDays notificationsEnabled');

    let reminded = 0;
    for (const sub of subscriptions) {
      const user = sub.userId;
      if (!user || !user.notificationsEnabled) continue;

      const billingDate = new Date(sub.nextBillingDate);
      billingDate.setHours(0, 0, 0, 0);
      const daysUntil = Math.ceil((billingDate - today) / (1000 * 60 * 60 * 24));

      const reminderDays = user.reminderDays || 3;

      // Send at user's custom reminder day, or at 1 day remaining
      if (daysUntil === reminderDays || (daysUntil === 1 && reminderDays !== 1)) {
        await sendRenewalReminder(user.email, { user, subscription: sub, daysUntil });
        reminded++;
      }
    }

    console.log('[CRON] Renewal check done. Reminders sent:', reminded);
  } catch (err) {
    console.error('[CRON] Renewal checker failed:', err.message);
  }
}, { timezone: 'Asia/Kolkata' });

module.exports = {};
