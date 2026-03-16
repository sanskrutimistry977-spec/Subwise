const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const { getNextBillingDate } = require('../services/subscriptionService');

/**
 * statusUpdater — runs every day at midnight IST
 *
 * For Active subscriptions whose nextBillingDate has passed:
 *   - Advances nextBillingDate to the next cycle (subscription auto-renews)
 *
 * For Paused/Cancelled subscriptions whose nextBillingDate has passed:
 *   - Marks them Expired (they were not paid/renewed)
 *
 * This is the correct behaviour for a recurring subscription app.
 */
cron.schedule('0 0 * * *', async () => {
  console.log('[CRON] Running status updater...');
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // --- Active subs past billing date: advance to next cycle ---
    const activeOverdue = await Subscription.find({
      status: 'Active',
      nextBillingDate: { $lt: today },
    });

    let renewed = 0;
    for (const sub of activeOverdue) {
      sub.nextBillingDate = getNextBillingDate(sub.nextBillingDate, sub.billingCycle);
      await sub.save();
      renewed++;
    }

    // --- Non-active subs past billing date: mark Expired ---
    const expiredResult = await Subscription.updateMany(
      {
        status: { $in: ['Paused', 'Cancelled'] },
        nextBillingDate: { $lt: today },
      },
      { $set: { status: 'Expired' } }
    );

    console.log(
      `[CRON] Status update done. Renewed: ${renewed}, Expired: ${expiredResult.modifiedCount}`
    );
  } catch (err) {
    console.error('[CRON] Status updater failed:', err.message);
  }
}, { timezone: 'Asia/Kolkata' });

module.exports = {};
