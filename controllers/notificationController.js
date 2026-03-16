/**
 * notificationController.js
 *
 * GET  /notifications           — full notifications page
 * GET  /notifications/data      — JSON for topbar bell dropdown (AJAX)
 * POST /notifications/read/:id  — mark one notification read
 * POST /notifications/read-all  — mark all notifications read
 */
const { getNotifications, getUnreadCount, markRead, markAllRead } =
  require('../services/notificationService');

const getNotificationsPage = async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      getNotifications(req.user._id, 50),
      getUnreadCount(req.user._id),
    ]);
    res.render('user/notifications', {
      title:         'Notifications',
      layout:        'layouts/main',
      active:        'notifications',
      notifications,
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
};

// Returns latest 10 notifications + unread count — consumed by the topbar bell
const getNotificationsData = async (req, res) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      getNotifications(req.user._id, 10),
      getUnreadCount(req.user._id),
    ]);
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const markOneRead = async (req, res) => {
  try {
    await markRead(req.params.id, req.user._id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

const markAllReadController = async (req, res, next) => {
  try {
    await markAllRead(req.user._id);
    if (req.headers.accept?.includes('application/json')) {
      return res.json({ success: true });
    }
    req.flash('success', 'All notifications marked as read.');
    res.redirect('/notifications');
  } catch (err) {
    next(err);
  }
};

module.exports = { getNotificationsPage, getNotificationsData, markOneRead, markAllReadController };
