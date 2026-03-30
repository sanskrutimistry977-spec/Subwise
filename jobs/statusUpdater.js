const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const { getNextBillingDate } = require('../services/subscriptionService');
const { calculateHealthScoreWithDecay } = require('../services/healthScore');

/**
 * statusUpdater — runs every day at midnight IST
 *
 * 1. Active auto-renewing subs past billing date → advance to next cycle
 * 2. Active non-auto subs past billing date → mark Expired
 * 3. Paused/Cancelled subs past billing date → mark Expired
 * 4. Recalculate health scores with time-based decay
 */
cron.schedule('0 0 * * *', async () => {
  console.log('[CRON] Running status updater...');
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // --- Active subs past billing date ---
    const activeOverdue = await Subscription.find({
      status: 'Active',
      nextBillingDate: { $lt: today },
    });

    let renewed = 0;
    let manualExpired = 0;
    for (const sub of activeOverdue) {
      if (sub.isAutoRenewing !== false) {
        // Auto-renewing: silently advance to next billing cycle
        sub.nextBillingDate = getNextBillingDate(sub.nextBillingDate, sub.billingCycle);
        await sub.save();
        renewed++;
      } else {
        // NOT auto-renewing — mark expired so user knows to renew manually
        sub.status = 'Expired';
        await sub.save();
        manualExpired++;
      }
    }

    // --- Non-active subs past billing date: mark Expired ---
    const expiredResult = await Subscription.updateMany(
      {
        status: { $in: ['Paused', 'Cancelled'] },
        nextBillingDate: { $lt: today },
      },
      { $set: { status: 'Expired' } }
    );

    // --- Recalculate health scores with time-based decay ---
    const activeSubs = await Subscription.find({ status: 'Active' }).populate('userId');
    let healthUpdated = 0;
    for (const sub of activeSubs) {
      if (!sub.userId) continue;
      const newScore = calculateHealthScoreWithDecay(sub.usageFrequency, sub.cost, sub.usageLog, sub.userId.currency || 'INR');
      if (newScore !== sub.healthScore) {
        sub.healthScore = newScore;
        await sub.save();
        healthUpdated++;
      }
    }

    console.log(
      `[CRON] Status update done. Renewed: ${renewed}, ManualExpired: ${manualExpired}, Expired: ${expiredResult.modifiedCount}, HealthUpdated: ${healthUpdated}`
    );
  } catch (err) {
    console.error('[CRON] Status updater failed:', err.message);
  }
}, { timezone: 'Asia/Kolkata' });

module.exports = {};
