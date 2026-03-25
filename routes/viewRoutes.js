const express = require('express');
const router = express.Router();
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const { verifyToken, optionalAuth } = require('../middleware/authMiddleware');
const { getUserSubscriptions, calculateMoneySaved } = require('../services/subscriptionService');
const { getDashboardAnalytics } = require('../services/analyticsService');

// Landing page — public
router.get('/', optionalAuth, (req, res) => {
  if (req.user) {
    return res.redirect(req.user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
  }
  res.render('landing', { title: 'SubWise — Manage Your Subscriptions', layout: 'layouts/landing' });
});

// Auth pages — public
router.get('/login', optionalAuth, (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
  res.render('auth/login', {
    title: 'Login',
    layout: 'layouts/auth',
    adminLogin: false,
  });
});

// Separate admin login entry point — keeps role selector off public login
router.get('/admin/login', optionalAuth, (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
  res.render('auth/login', {
    title: 'Admin Login',
    layout: 'layouts/auth',
    adminLogin: true,
  });
});

router.get('/register', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/register', { title: 'Register', layout: 'layouts/auth' });
});

// User dashboard — protected
router.get('/dashboard', verifyToken, async (req, res, next) => {
  try {
    const { subscriptions, stats } = await getUserSubscriptions(req.user._id);
    const analytics = await getDashboardAnalytics(req.user, subscriptions, stats);
    const moneySaved = await calculateMoneySaved(req.user._id);

    res.render('user/dashboard', {
      title: 'Dashboard',
      layout: 'layouts/main',
      stats,
      upcoming: analytics.upcoming,
      recentSubscriptions: subscriptions.slice(0, 5),
      active: 'dashboard',
      // Budget
      budgetLimit: analytics.budgetLimit,
      monthlySpent: analytics.monthlySpent,
      budgetPct: analytics.budgetPct,
      budgetStatus: analytics.budgetStatus,
      // Trend
      trendData: analytics.trendData,
      moneySaved,
    });
  } catch (err) {
    next(err);
  }
});

// Renewals calendar — protected
router.get('/renewals', verifyToken, async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const in7Days = new Date(today); in7Days.setDate(today.getDate() + 7);
    const in30Days = new Date(today); in30Days.setDate(today.getDate() + 30);

    // All active subscriptions sorted by next billing date
    const allActive = await Subscription.find({ userId: req.user._id, status: 'Active' })
      .sort({ nextBillingDate: 1 })
      .lean();

    const overdueList = allActive.filter(s => new Date(s.nextBillingDate) < today);
    const next7Days = allActive.filter(s => {
      const d = new Date(s.nextBillingDate);
      return d >= today && d <= in7Days;
    });
    const next30Days = allActive.filter(s => {
      const d = new Date(s.nextBillingDate);
      return d > in7Days && d <= in30Days;
    });
    const laterList = allActive.filter(s => new Date(s.nextBillingDate) > in30Days);

    // Total cost of bills due in the next 30 days (using actual billing cost)
    const due30Total = [...next7Days, ...next30Days]
      .reduce((sum, s) => sum + (s.cost || 0), 0)
      .toFixed(2);

    res.render('user/renewals', {
      title: 'Renewals',
      layout: 'layouts/main',
      active: 'renewals',
      overdueList,
      next7Days,
      next30Days,
      laterList,
      due30Total,
    });
  } catch (err) {
    next(err);
  }
});

// Recommendations — protected, shows plans from DB
router.get('/recommendations', verifyToken, async (req, res, next) => {
  try {
    const { category } = req.query;
    const query = { isActive: true };
    if (category && category !== 'all') query.category = category;

    const plans = await Plan.find(query).sort({ featured: -1, rating: -1 });
    const featured = plans.filter((p) => p.featured);

    res.render('user/recommendations', {
      title: 'Recommendations',
      layout: 'layouts/main',
      plans,
      featured,
      activeCategory: category || 'all',
      active: 'recommendations'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
