const { ROLES } = require('../config/constants');

/**
 * requireAdmin — blocks non-admin users from admin routes
 * Must be used AFTER verifyToken middleware
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }
    req.flash('error', 'Access denied. Admin only area.');
    return res.redirect('/dashboard');
  }
  next();
};

/**
 * requireUser — ensures the logged-in user is a regular user (not admin on user routes)
 * Optional — use if you want to prevent admins from hitting user-specific routes
 */
const requireUser = (req, res, next) => {
  if (!req.user || req.user.role !== ROLES.USER) {
    return res.redirect('/admin/dashboard');
  }
  next();
};

module.exports = { requireAdmin, requireUser };
