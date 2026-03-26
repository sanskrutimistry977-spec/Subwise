const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const Notification = require('../models/Notification');
const { sendRenewalReminder } = require('../services/emailService');
const { createIfNotExists } = require('../services/notificationService');

/**
 * renewalChecker — runs every day at 8:00 AM IST
 *
 * For each active subscription:
 *  1. Creates an in-app NOTIFICATION (always, deduplicated per day)
 *  2. Sends a renewal reminder EMAIL only if not already sent today
 *
 * Email deduplication: checks Notification.emailSent flag to avoid
 * sending multiple emails for the same subscription on the same day.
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
      if (!user) continue;

      const billingDate = new Date(sub.nextBillingDate);
      billingDate.setHours(0, 0, 0, 0);
      const daysUntil = Math.ceil((billingDate - today) / (1000 * 60 * 60 * 24));

      const reminderDays = user.reminderDays || 3;
      const shouldNotify = daysUntil === reminderDays || (daysUntil === 1 && reminderDays !== 1) || daysUntil === 0;

      if (shouldNotify) {
        // --- In-app notification (always, deduplicated per day) ---
        const dayLabel = daysUntil === 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
        await createIfNotExists({
          userId: user._id,
          type: 'renewal',
          title: `${sub.serviceName} renews ${dayLabel}`,
          message: `Your ${sub.serviceName} (${sub.planName || sub.billingCycle}) subscription of \u20b9${sub.cost} renews ${dayLabel} on ${billingDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.`,
          linkedId: sub._id,
        });

        // --- Email reminder (only if user opted in AND not already sent today) ---
        if (user.notificationsEnabled) {
          // Check if email was already sent for this subscription today
          const alreadySent = await Notification.findOne({
            userId: user._id,
            type: 'renewal',
            linkedId: sub._id,
            emailSent: true,
            createdAt: { $gte: today },
          });

          if (!alreadySent) {
            const sent = await sendRenewalReminder(user.email, { user, subscription: sub, daysUntil });
            if (sent) {
              // Mark the notification as email-sent
              await Notification.findOneAndUpdate(
                { userId: user._id, type: 'renewal', linkedId: sub._id, createdAt: { $gte: today } },
                { emailSent: true }
              );
              reminded++;
            }
          }
        }
      }
    }

    console.log('[CRON] Renewal check done. Email reminders sent:', reminded);
  } catch (err) {
    console.error('[CRON] Renewal checker failed:', err.message);
  }
}, { timezone: 'Asia/Kolkata' });

module.exports = {};
