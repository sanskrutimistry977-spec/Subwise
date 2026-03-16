const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscriptionController');
const { verifyToken } = require('../middleware/authMiddleware');

// All subscription routes require authentication
router.use(verifyToken);

// View routes
router.get('/', subscriptionController.getSubscriptionsPage);
router.get('/add', subscriptionController.getAddSubscriptionPage);
router.get('/export/csv', subscriptionController.exportSubscriptionsCSV);
router.get('/:id/edit', subscriptionController.getEditSubscriptionPage);
router.get('/:id', subscriptionController.getSubscriptionDetail);

// Form POST routes (non-AJAX)
router.post('/add', subscriptionController.createSubscriptionForm);
router.post('/:id/edit', subscriptionController.updateSubscriptionForm);

// API routes (AJAX)
router.post('/api', subscriptionController.createSubscription);
router.put('/api/:id', subscriptionController.updateSubscription);
router.delete('/api/:id', subscriptionController.deleteSubscription);
router.patch('/api/:id/status', subscriptionController.toggleStatus);
router.post('/api/:id/usage', subscriptionController.logUsage);

module.exports = router;
