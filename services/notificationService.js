/**
 * notificationService.js — create and query in-app notifications
 *
 * Used by:
 *   scannerController  — scan complete
 *   renewalChecker job — upcoming renewal
 *   viewRoutes         — budget warning
 */
const Notification = require('../models/Notification');

/**
 * Create a single notification.
 * Never throws — a notification failure must never break the main request flow.
 */
const createNotification = async ({ userId, type, title, message, linkedId = null }) => {
  try {
    await Notification.create({ userId, type, title, message, linkedId });
  } catch (err) {
    console.error('[NOTIFICATION] Failed to create:', err.message);
  }
};

/**
 * Create a notification ONLY if one of the same type and linkedId was not 
 * already created today. This prevents spam from daily cron jobs.
 */
const createIfNotExists = async ({ userId, type, title, message, linkedId = null }) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const query = { userId, type, createdAt: { $gte: todayStart } };
    if (linkedId) query.linkedId = linkedId;
    else query.title = title; // for budget/system notifications without linkedId

    const existing = await Notification.findOne(query);
    if (existing) return false; // already notified today

    await Notification.create({ userId, type, title, message, linkedId });
    return true;
  } catch (err) {
    console.error('[NOTIFICATION] Failed to createIfNotExists:', err.message);
    return false;
  }
};

/**
 * Delete a notification.
 */
const deleteNotification = async (notificationId, userId) =>
  Notification.findOneAndDelete({ _id: notificationId, userId });

/**
 * Get all notifications for a user, newest first.
 */
const getNotifications = async (userId, limit = 50) =>
  Notification.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();

/**
 * Count unread notifications — used for the topbar badge number.
 */
const getUnreadCount = async (userId) =>
  Notification.countDocuments({ userId, isRead: false });

/**
 * Mark one notification as read.
 */
const markRead = async (notificationId, userId) =>
  Notification.findOneAndUpdate({ _id: notificationId, userId }, { isRead: true });

/**
 * Mark ALL notifications for a user as read.
 */
const markAllRead = async (userId) =>
  Notification.updateMany({ userId, isRead: false }, { isRead: true });

module.exports = { createNotification, createIfNotExists, deleteNotification, getNotifications, getUnreadCount, markRead, markAllRead };



