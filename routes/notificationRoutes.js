/**
 * notificationRoutes.js
 * Mounted at /notifications in server.js
 */
const express = require('express');
const router  = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  getNotificationsPage, getNotificationsData,
  markOneRead, markAllReadController,
} = require('../controllers/notificationController');

router.get('/',           verifyToken, getNotificationsPage);
router.get('/data',       verifyToken, getNotificationsData);   // AJAX endpoint for bell
router.post('/read/:id',  verifyToken, markOneRead);
router.post('/read-all',  verifyToken, markAllReadController);

module.exports = router;
