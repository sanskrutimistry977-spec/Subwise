const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken, optionalAuth } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

// View routes
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
// Logout (state-changing): use POST to reduce CSRF risk.
router.post('/logout', authController.logout);

// Profile (protected)
router.get('/profile', verifyToken, authController.getProfile);
router.post('/profile', verifyToken, authController.updateProfile);
router.post('/profile/password', verifyToken, authController.changePassword);

// API (for AJAX / future mobile client)
router.post('/api/auth/register', authLimiter, authController.apiRegister);
router.post('/api/auth/login', authLimiter, authController.apiLogin);

// ─── Password reset (public) ─────────────────────────────────────────
router.get('/forgot-password', optionalAuth, (req, res) => {
  if (req.user) {
    return res.redirect(req.user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
  }
  res.render('auth/forgot-password', { title: 'Forgot Password', layout: 'layouts/auth' });
});

router.post('/forgot-password', authLimiter, authController.forgotPassword);

router.get('/reset-password/:token', optionalAuth, (req, res) => {
  if (req.user) {
    return res.redirect(req.user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
  }
  res.render('auth/reset-password', { title: 'Reset Password', layout: 'layouts/auth', token: req.params.token });
});

router.post('/reset-password/:token', authLimiter, authController.resetPassword);

module.exports = router;
