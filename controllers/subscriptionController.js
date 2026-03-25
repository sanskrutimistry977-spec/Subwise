const subscriptionService = require('../services/subscriptionService');
const Subscription = require('../models/Subscription');
const { CATEGORIES, BILLING_CYCLES, SUBSCRIPTION_STATUSES } = require('../config/constants');
const { calculateHealthScore, getHealthLabel } = require('../services/healthScore');
const { toMonthlyCost } = require('../services/subscriptionService');

// ─── VIEWS ───────────────────────────────────────────────────────────────────

const getSubscriptionDetail = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!subscription) {
      req.flash('error', 'Subscription not found.');
      return res.redirect('/subscriptions');
    }

    const monthlyCost = toMonthlyCost(subscription.cost, subscription.billingCycle).toFixed(2);
    const yearlyCost  = (toMonthlyCost(subscription.cost, subscription.billingCycle) * 12).toFixed(2);
    const daysUntil   = subscription.daysUntilBilling ?? 0;
    const activeSinceDays = Math.floor((new Date() - new Date(subscription.startDate)) / (1000 * 60 * 60 * 24));
    const { label: healthLabel, level: healthLevel } = getHealthLabel(subscription.healthScore);

    res.render('user/subscription-detail', {
      title: subscription.serviceName,
      layout: 'layouts/main',
      subscription,
      monthlyCost,
      yearlyCost,
      daysUntil,
      activeSinceDays,
      healthLabel,
      healthLevel,
      active: 'subscriptions'
    });
  } catch (err) {
    next(err);
  }
};

const getSubscriptionsPage = async (req, res, next) => {
  try {
    const filters = {
      status: req.query.status || 'all',
      category: req.query.category || 'all'
    };

    const { subscriptions, stats } = await subscriptionService.getUserSubscriptions(req.user._id, filters);

    // Budget data
    const budgetLimit = req.user.budgetLimit || null;
    const monthlySpent = parseFloat(stats.totalCost);
    let budgetPct = null, budgetStatus = null;
    if (budgetLimit) {
      budgetPct = Math.min(Math.round((monthlySpent / budgetLimit) * 100), 999);
      budgetStatus = budgetPct >= 100 ? 'exceeded' : budgetPct >= 80 ? 'warning' : 'ok';
    }

    res.render('user/subscriptions', {
      title: 'My Subscriptions',
      layout: 'layouts/main',
      subscriptions,
      stats,
      filters,
      categories: CATEGORIES,
      statuses: SUBSCRIPTION_STATUSES,
      active: 'subscriptions',
      budgetLimit,
      monthlySpent,
      budgetPct,
      budgetStatus,
    });
  } catch (err) {
    next(err);
  }
};

const getAddSubscriptionPage = async (req, res, next) => {
  try {
    res.render('user/add-subscription', {
      title: 'Add Subscription',
      layout: 'layouts/main',
      categories: CATEGORIES,
      billingCycles: BILLING_CYCLES,
      subscription: null, // null = add mode
      active: 'subscriptions'
    });
  } catch (err) {
    next(err);
  }
};

const getEditSubscriptionPage = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!subscription) {
      req.flash('error', 'Subscription not found.');
      return res.redirect('/subscriptions');
    }

    res.render('user/add-subscription', {
      title: 'Edit Subscription',
      layout: 'layouts/main',
      categories: CATEGORIES,
      billingCycles: BILLING_CYCLES,
      subscription, // non-null = edit mode
      active: 'subscriptions'
    });
  } catch (err) {
    next(err);
  }
};

// ─── API ──────────────────────────────────────────────────────────────────────

const createSubscription = async (req, res, next) => {
  try {
    const existing = await Subscription.findOne({
      userId: req.user._id,
      serviceName: { $regex: new RegExp(`^${req.body.serviceName}$`, 'i') },
      status: 'Active'
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `You already have an active ${req.body.serviceName} subscription. Did you mean to edit it?`,
        existingId: existing._id
      });
    }

    const subscription = await subscriptionService.createSubscription(req.user._id, req.body);
    res.status(201).json({ success: true, subscription });
  } catch (err) {
    next(err);
  }
};

const updateSubscription = async (req, res, next) => {
  try {
    const subscription = await subscriptionService.updateSubscription(req.params.id, req.user._id, req.body);
    res.json({ success: true, subscription });
  } catch (err) {
    next(err);
  }
};

const deleteSubscription = async (req, res, next) => {
  try {
    const result = await Subscription.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Subscription not found.' });
    }

    res.json({ success: true, message: 'Subscription deleted.' });
  } catch (err) {
    next(err);
  }
};

const toggleStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!SUBSCRIPTION_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const subscription = await Subscription.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { status },
      { new: true }
    );

    if (!subscription) {
      return res.status(404).json({ success: false, message: 'Subscription not found.' });
    }

    res.json({ success: true, subscription });
  } catch (err) {
    next(err);
  }
};

const logUsage = async (req, res, next) => {
  try {
    const subscription = await subscriptionService.logUsage(req.params.id, req.user._id, req.body.note);
    res.json({ success: true, subscription });
  } catch (err) {
    next(err);
  }
};

// Form-based create (non-AJAX POST from add-subscription form)
const createSubscriptionForm = async (req, res, next) => {
  try {
    const existing = await Subscription.findOne({
      userId: req.user._id,
      serviceName: { $regex: new RegExp(`^${req.body.serviceName}$`, 'i') },
      status: 'Active'
    });

    if (existing) {
      req.flash('error', `You already have an active ${req.body.serviceName} subscription. Did you mean to edit it?`);
      return res.redirect('/subscriptions/add');
    }

    await subscriptionService.createSubscription(req.user._id, req.body);
    req.flash('success', '✓ Subscription added successfully!');
    res.redirect('/subscriptions');
  } catch (err) {
    req.flash('error', err.message || 'Failed to add subscription.');
    res.redirect('/subscriptions/add');
  }
};

const updateSubscriptionForm = async (req, res, next) => {
  try {
    await subscriptionService.updateSubscription(req.params.id, req.user._id, req.body);
    req.flash('success', '✓ Subscription updated successfully!');
    res.redirect('/subscriptions');
  } catch (err) {
    req.flash('error', err.message || 'Failed to update subscription.');
    res.redirect(`/subscriptions/${req.params.id}/edit`);
  }
};

// CSV Export
const exportSubscriptionsCSV = async (req, res, next) => {
  try {
    const subscriptions = await Subscription.find({ userId: req.user._id }).sort({ nextBillingDate: 1 });

    const headers = ['Service Name', 'Plan', 'Category', 'Cost (₹)', 'Billing Cycle', 'Monthly Cost (₹)', 'Status', 'Start Date', 'Next Billing', 'Health Score', 'Usage Frequency', 'Notes'];

    const sanitizeCSV = (val) => {
      if (typeof val !== 'string') return val;
      // CSV Injection: prefix with single quote if it starts with special chars
      if (['=', '+', '-', '@'].includes(val.charAt(0))) {
        return `'${val}`;
      }
      return val;
    };

    const rows = subscriptions.map(sub => {
      const monthly = toMonthlyCost(sub.cost, sub.billingCycle).toFixed(2);
      const csvFields = [
        sub.serviceName,
        sub.planName,
        sub.category,
        sub.cost,
        sub.billingCycle,
        monthly,
        sub.status,
        new Date(sub.startDate).toLocaleDateString('en-IN'),
        new Date(sub.nextBillingDate).toLocaleDateString('en-IN'),
        sub.healthScore,
        sub.usageFrequency,
        sub.notes
      ].map(f => {
        const sanitized = sanitizeCSV(String(f || ''));
        return `"${sanitized.replace(/"/g, '""')}"`;
      });

      return csvFields.join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const filename = `subwise-subscriptions-${new Date().toISOString().split('T')[0]}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSubscriptionsPage,
  getAddSubscriptionPage,
  getEditSubscriptionPage,
  getSubscriptionDetail,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  toggleStatus,
  logUsage,
  createSubscriptionForm,
  updateSubscriptionForm,
  exportSubscriptionsCSV
};
