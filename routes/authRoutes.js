const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

// View routes
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.get('/logout', authController.logout);

// Forgot / Reset Password
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password/:token', authLimiter, authController.resetPassword);

// Profile (protected)
router.get('/profile', verifyToken, authController.getProfile);
router.post('/profile', verifyToken, authController.updateProfile);
router.post('/profile/password', verifyToken, authController.changePassword);

// API (for AJAX / future mobile client)
router.post('/api/auth/register', authLimiter, authController.apiRegister);
router.post('/api/auth/login', authLimiter, authController.apiLogin);

module.exports = router;
