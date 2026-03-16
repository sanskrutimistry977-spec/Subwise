const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Plan = require('../models/Plan');
const { CATEGORIES, BILLING_CYCLES } = require('../config/constants');

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

const getDashboard = async (req, res, next) => {
  try {
    const [totalUsers, totalSubscriptions, activeSubs, plans] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Subscription.countDocuments(),
      Subscription.countDocuments({ status: 'Active' }),
      Plan.countDocuments({ isActive: true })
    ]);

    // Recent users
    const recentUsers = await User.find({ role: 'user' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email createdAt');

    // Platform monthly revenue
    const { toMonthlyCost } = require('../services/subscriptionService');
    const activeSubs_data = await Subscription.find({ status: 'Active' });
    const monthlyRevenue = activeSubs_data
      .reduce((sum, s) => sum + toMonthlyCost(s.cost, s.billingCycle), 0)
      .toFixed(2);

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      layout: 'layouts/admin',
      stats: { totalUsers, totalSubscriptions, activeSubs, plans, monthlyRevenue },
      recentUsers,
      active: 'dashboard'
    });
  } catch (err) {
    next(err);
  }
};

// ─── USER DETAIL ─────────────────────────────────────────────────────────────

const getUserDetail = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user || user.role === 'admin') {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/users');
    }

    const { toMonthlyCost } = require('../services/subscriptionService');

    // All subscriptions for this user
    const subscriptions = await Subscription.find({ userId: user._id }).sort({ nextBillingDate: 1 });

    // Compute stats
    let totalMonthly = 0;
    const categoryMap = {};
    subscriptions.forEach(sub => {
      const m = toMonthlyCost(sub.cost, sub.billingCycle);
      totalMonthly += m;
      const cat = sub.category || 'Other';
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    });

    const activeCount    = subscriptions.filter(s => s.status === 'Active').length;
    const avgHealth      = subscriptions.length
      ? Math.round(subscriptions.reduce((s, x) => s + x.healthScore, 0) / subscriptions.length)
      : 0;

    const categoryBreakdown = Object.entries(categoryMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Upcoming renewals (7 days)
    const today   = new Date();
    const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcoming = subscriptions.filter(
      s => s.status === 'Active' && s.nextBillingDate >= today && s.nextBillingDate <= in7Days
    );

    res.render('admin/user-detail', {
      title: `User: ${user.name}`,
      layout: 'layouts/admin',
      targetUser: user,
      subscriptions,
      stats: {
        total: subscriptions.length,
        activeCount,
        avgHealth,
        totalMonthly: totalMonthly.toFixed(2),
        yearlyProjection: (totalMonthly * 12).toFixed(2),
      },
      categoryBreakdown,
      upcoming,
      active: 'users'
    });
  } catch (err) {
    next(err);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({ role: 'user' }).sort({ createdAt: -1 });

    // Count subscriptions per user
    const userIds = users.map((u) => u._id);
    const subCounts = await Subscription.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: '$userId', count: { $sum: 1 } } }
    ]);
    const subCountMap = {};
    subCounts.forEach((s) => { subCountMap[s._id.toString()] = s.count; });

    const usersWithCount = users.map((u) => ({
      ...u.toObject(),
      subscriptionCount: subCountMap[u._id.toString()] || 0
    }));

    res.render('admin/users', {
      title: 'User Management',
      layout: 'layouts/admin',
      users: usersWithCount,
      active: 'users'
    });
  } catch (err) {
    next(err);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    user.isActive = !user.isActive;
    await user.save();
    res.json({ success: true, isActive: user.isActive });
  } catch (err) {
    next(err);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    // Also delete their subscriptions
    await Subscription.deleteMany({ userId: user._id });
    await user.deleteOne();
    res.json({ success: true, message: 'User and their data deleted.' });
  } catch (err) {
    next(err);
  }
};

// ─── PLAN MANAGEMENT ─────────────────────────────────────────────────────────

const getPlans = async (req, res, next) => {
  try {
    const plans = await Plan.find().sort({ createdAt: -1 });
    res.render('admin/plans', {
      title: 'Plan Catalog',
      layout: 'layouts/admin',
      plans,
      categories: CATEGORIES,
      billingCycles: BILLING_CYCLES,
      active: 'plans'
    });
  } catch (err) {
    next(err);
  }
};

const createPlan = async (req, res, next) => {
  try {
    const plan = await Plan.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, plan });
  } catch (err) {
    next(err);
  }
};

const updatePlan = async (req, res, next) => {
  try {
    const plan = await Plan.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
    res.json({ success: true, plan });
  } catch (err) {
    next(err);
  }
};

const deletePlan = async (req, res, next) => {
  try {
    const plan = await Plan.findByIdAndDelete(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
    res.json({ success: true, message: 'Plan deleted.' });
  } catch (err) {
    next(err);
  }
};

// ─── ALL SUBSCRIPTIONS VIEW ───────────────────────────────────────────────────

const getAllSubscriptions = async (req, res, next) => {
  try {
    const subscriptions = await Subscription.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    res.render('admin/subscriptions', {
      title: 'All Subscriptions',
      layout: 'layouts/admin',
      subscriptions,
      active: 'subscriptions'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboard,
  getUsers,
  getUserDetail,
  toggleUserStatus,
  deleteUser,
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
  getAllSubscriptions
};

// ─── RECOMMENDATIONS MANAGEMENT ──────────────────────────────────────────────

const getRecommendations = async (req, res, next) => {
  try {
    const plans = await Plan.find().sort({ featured: -1, createdAt: -1 });
    res.render('admin/recommendations', {
      title: 'Recommendations',
      layout: 'layouts/admin',
      plans,
      categories: CATEGORIES,
      active: 'recommendations'
    });
  } catch (err) {
    next(err);
  }
};

const togglePlanFeatured = async (req, res, next) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
    plan.featured = !plan.featured;
    await plan.save();
    res.json({ success: true, featured: plan.featured });
  } catch (err) {
    next(err);
  }
};

const togglePlanActive = async (req, res, next) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
    plan.isActive = !plan.isActive;
    await plan.save();
    res.json({ success: true, isActive: plan.isActive });
  } catch (err) {
    next(err);
  }
};

// Admin analytics
const getAdminAnalytics = async (req, res, next) => {
  try {
    const { toMonthlyCost } = require('../services/subscriptionService');
    const subscriptions = await Subscription.find({ status: 'Active' }).populate('userId', 'name email');

    let totalMonthlyRevenue = 0;
    const categoryMap = {};
    subscriptions.forEach(sub => {
      const monthly = toMonthlyCost(sub.cost, sub.billingCycle);
      totalMonthlyRevenue += monthly;
      const cat = sub.category || 'Other';
      if (!categoryMap[cat]) categoryMap[cat] = { count: 0, totalCost: 0 };
      categoryMap[cat].count++;
      categoryMap[cat].totalCost += monthly;
    });

    const categoryBreakdown = Object.entries(categoryMap)
      .map(([name, data]) => ({ name, count: data.count, totalCost: data.totalCost.toFixed(2) }))
      .sort((a, b) => parseFloat(b.totalCost) - parseFloat(a.totalCost));

    res.render('admin/analytics', {
      title: 'Platform Analytics',
      layout: 'layouts/admin',
      analytics: {
        totalMonthlyRevenue: totalMonthlyRevenue.toFixed(2),
        totalActiveSubs: subscriptions.length,
        categoryBreakdown
      },
      active: 'analytics'
    });
  } catch (err) {
    next(err);
  }
};

// Update existing exports
Object.assign(module.exports, {
  getRecommendations,
  togglePlanFeatured,
  togglePlanActive,
  getAdminAnalytics
});
