const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/roleMiddleware');

// ALL admin routes — must be authenticated AND admin
router.use(verifyToken, requireAdmin);

// Dashboard
router.get('/dashboard', adminController.getDashboard);

// Users
router.get('/users', adminController.getUsers);
router.get('/users/:id', adminController.getUserDetail);
router.patch('/users/:id/toggle', adminController.toggleUserStatus);
router.delete('/users/:id', adminController.deleteUser);

// Plans
router.get('/plans', adminController.getPlans);
router.post('/plans', adminController.createPlan);
router.put('/plans/:id', adminController.updatePlan);
router.delete('/plans/:id', adminController.deletePlan);

// All subscriptions overview
router.get('/subscriptions', adminController.getAllSubscriptions);

// Recommendations management
router.get('/recommendations', adminController.getRecommendations);
router.patch('/plans/:id/toggle-featured', adminController.togglePlanFeatured);
router.patch('/plans/:id/toggle-active', adminController.togglePlanActive);

// Admin analytics
router.get('/analytics', adminController.getAdminAnalytics);

module.exports = router;
