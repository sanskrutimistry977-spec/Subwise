const express = require('express');
const router = express.Router();
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const { verifyToken } = require('../middleware/authMiddleware');
const { optionalAuth } = require('../middleware/authMiddleware');
const { getUserSubscriptions, toMonthlyCost, calculateMoneySaved } = require('../services/subscriptionService');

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

router.get('/forgot-password', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  const authController = require('../controllers/authController');
  authController.getForgotPasswordPage(req, res);
});

router.get('/reset-password/:token', optionalAuth, (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  const authController = require('../controllers/authController');
  authController.getResetPasswordPage(req, res);
});

// User dashboard — protected
router.get('/dashboard', verifyToken, async (req, res, next) => {
  try {
    const { subscriptions, stats } = await getUserSubscriptions(req.user._id);

    // Upcoming renewals (next 7 days)
    const today = new Date();
    const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcoming = subscriptions.filter(
      (s) => s.status === 'Active' && s.nextBillingDate >= today && s.nextBillingDate <= in7Days
    );

    // ── Budget data ──
    const budgetLimit = req.user.budgetLimit || null;
    const monthlySpent = parseFloat(stats.totalCost);
    let budgetPct = null;
    let budgetStatus = null; // 'ok' | 'warning' | 'exceeded'
    if (budgetLimit) {
      budgetPct = Math.min(Math.round((monthlySpent / budgetLimit) * 100), 999);
      budgetStatus = budgetPct >= 100 ? 'exceeded' : budgetPct >= 80 ? 'warning' : 'ok';
    }

    // ── 6-month spending trend ──
    // Build last 6 calendar months
    const trendMonths = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      trendMonths.push({
        label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
        year: d.getFullYear(),
        month: d.getMonth(), // 0-indexed
        total: 0,
      });
    }

    // For each active subscription: allocate its monthly cost to every month it was active
    const allSubs = await Subscription.find({ userId: req.user._id });
    allSubs.forEach((sub) => {
      const monthlyCost = toMonthlyCost(sub.cost, sub.billingCycle);
      const subStart = new Date(sub.startDate);

      trendMonths.forEach((m) => {
        const mStart = new Date(m.year, m.month, 1);
        const mEnd   = new Date(m.year, m.month + 1, 0); // last day of month

        // Sub was active during this month if:
        // 1. It started on or before the end of this month
        // 2. It was NOT cancelled/paused/expired before this month started
        const wasActiveInMonth = subStart <= mEnd && (
          sub.status === 'Active' ||
          // For cancelled/paused/expired: only count if the status change happened AFTER this month
          (sub.updatedAt && new Date(sub.updatedAt) >= mStart)
        );

        if (wasActiveInMonth) {
          m.total += monthlyCost;
        }
      });
    });

    const trendData = {
      labels: trendMonths.map((m) => m.label),
      values: trendMonths.map((m) => parseFloat(m.total.toFixed(2))),
    };

    const moneySaved = await calculateMoneySaved(req.user._id);

    res.render('user/dashboard', {
      title: 'Dashboard',
      layout: 'layouts/main',
      stats,
      upcoming,
      recentSubscriptions: subscriptions.slice(0, 5),
      active: 'dashboard',
      // Budget
      budgetLimit,
      monthlySpent,
      budgetPct,
      budgetStatus,
      // Trend
      trendData,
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

    const in7Days  = new Date(today); in7Days.setDate(today.getDate() + 7);
    const in30Days = new Date(today); in30Days.setDate(today.getDate() + 30);

    // All active subscriptions sorted by next billing date
    const allActive = await Subscription.find({ userId: req.user._id, status: 'Active' })
      .sort({ nextBillingDate: 1 })
      .lean();

    const overdueList = allActive.filter(s => new Date(s.nextBillingDate) < today);
    const next7Days   = allActive.filter(s => {
      const d = new Date(s.nextBillingDate);
      return d >= today && d <= in7Days;
    });
    const next30Days  = allActive.filter(s => {
      const d = new Date(s.nextBillingDate);
      return d > in7Days && d <= in30Days;
    });
    const laterList   = allActive.filter(s => new Date(s.nextBillingDate) > in30Days);

    // Total cost of bills due in the next 30 days (using actual billing cost)
    const due30Total = [...next7Days, ...next30Days]
      .reduce((sum, s) => sum + (s.cost || 0), 0)
      .toFixed(2);

    res.render('user/renewals', {
      title:       'Renewals',
      layout:      'layouts/main',
      active:      'renewals',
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

    let plans = await Plan.find(query).sort({ featured: -1, rating: -1 });
    
    // FALLBACK: If DB is empty, provide static recommendations so the page isn't empty
    if (plans.length === 0) {
      const staticPlans = [
        { name: 'Netflix', category: 'Streaming', description: 'Watch TV shows and movies anytime, anywhere.', rating: 4.8, pricing: 'Starts at ₹149', defaultCost: 649, featured: true, tags: ['Movies', 'TV', 'Entertainment'] },
        { name: 'Spotify', category: 'Music', description: 'Millions of songs and podcasts. Play on all your devices.', rating: 4.7, pricing: 'Starts at ₹119', defaultCost: 119, featured: true, tags: ['Music', 'Podcasts', 'Audio'] },
        { name: 'AWS', category: 'Development', description: 'Amazon Web Services offers reliable, scalable cloud computing.', rating: 4.9, pricing: 'Pay as you go', defaultCost: 1000, featured: false, tags: ['Cloud', 'Hosting', 'DevOps'] },
        { name: 'GitHub Pro', category: 'Development', description: 'Everything in Free plus 2GB of Codespaces storage.', rating: 4.9, pricing: '₹330/mo', defaultCost: 330, featured: false, tags: ['Code', 'Collaboration', 'Dev Tools'] },
        { name: 'Notion', category: 'Productivity', description: 'The all-in-one workspace for your notes, tasks, and wikis.', rating: 4.8, pricing: 'Free for personal', defaultCost: 660, featured: true, tags: ['Notes', 'Projects', 'Docs'] },
        { name: 'ChatGPT Plus', category: 'Productivity', description: 'Get early access to new features and faster response times.', rating: 4.9, pricing: '₹1660/mo', defaultCost: 1660, featured: false, tags: ['AI', 'Assistant', 'Tech'] },
        { name: 'Figma Pro', category: 'Design', description: 'The leading design tool for teams to build products together.', rating: 4.9, pricing: '₹990/editor', defaultCost: 990, featured: false, tags: ['UI/UX', 'Collaborative', 'Design'] },
        { name: 'Canva Pro', category: 'Design', description: 'Design anything. Publish anywhere. Professional templates.', rating: 4.7, pricing: '₹1070/mo', defaultCost: 1070, featured: false, tags: ['Design', 'Creative', 'Social Media'] },
        { name: 'Amazon Prime', category: 'Streaming', description: 'Streaming, free shipping, and exclusive shopping deals.', rating: 4.6, pricing: '₹299/mo', defaultCost: 299, featured: false, tags: ['Shipping', 'Movies', 'Shopping'] }
      ];

      plans = category && category !== 'all' 
        ? staticPlans.filter(p => p.category === category)
        : staticPlans;
    }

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
